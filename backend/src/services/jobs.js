import { randomUUID } from 'node:crypto'
import Job from '../models/ProcessingJob.js'
import { JobError } from './uploads.js'

const minute = 60_000

export function publicJob(job, includeTranscript = false) {
  return {
    id: job.id, status: job.status, language: job.language,
    createdAt: job.createdAt, duration: job.duration, error: job.error,
    hasAudio: job.hasAudio !== false,
    recipeTitle: job.recipe?.title,
    canRetry: job.status === 'FAILED' && !['INVALID_MEDIA', 'TOO_LONG', 'UPLOAD_MISMATCH',
      'TRANSCRIPTION_FAILED', 'UPLOAD_EXPIRED'].includes(job.error),
    ...(includeTranscript && job.status === 'COMPLETED' && {
      transcript: job.transcript,
      ...(job.recipe?.title && { recipe: job.recipe }),
    }),
  }
}

export function errorCode(error) {
  if (error instanceof JobError) return error.message
  if (error?.$metadata?.httpStatusCode === 403 || error.name === 'CredentialsProviderError') return 'AWS_ACCESS'
  if (error?.$metadata?.httpStatusCode === 404) return 'MISSING_OBJECT'
  return 'SERVICE_UNAVAILABLE'
}

export function jobService(config, storage, worker) {
  const scope = { family: config.family, bucket: config.bucket }
  const find = id => Job.findOne({ ...scope, _id: id })

  async function reserve({ size, sha256, language }, checkAccess) {
    const match = { ...scope, sha256, language }
    // Reading an existing transcript should continue working during a cloud outage.
    const cached = await Job.findOne(match)
    if (cached && (cached.status !== 'UPLOADING' || cached.confirmedAt)) {
      if (cached.size !== size) throw new JobError('UPLOAD_MISMATCH')
      const emptySpeech = !cached.transcript?.words?.length && !cached.transcript?.text?.trim()
      if (cached.status === 'COMPLETED' && emptySpeech && !cached.recipe?.title) {
        cached.status = 'EXTRACTING'
        cached.startedAt = new Date()
        cached.nextRunAt = new Date()
        await cached.save()
      }
      return { job: publicJob(cached) }
    }
    await checkAccess()
    let job
    try {
      job = await Job.findOneAndUpdate(match, {
        $setOnInsert: { _id: randomUUID().replaceAll('-', ''), size },
      }, { upsert: true, returnDocument: 'after' })
    } catch (error) {
      if (error.code !== 11000) throw error
      job = await Job.findOne(match)
    }
    if (job.size !== size) throw new JobError('UPLOAD_MISMATCH')
    if (job.status !== 'UPLOADING' || job.confirmedAt) return { job: publicJob(job) }
    const upload = await storage.sign(job)
    job.expiresAt = new Date(Date.now() + config.postSeconds * 1000)
    await job.save()
    return { job: publicJob(job), upload }
  }

  async function confirm(job) {
    if (job.status === 'UPLOADING' && !job.confirmedAt) {
      if (!job.expiresAt) throw new JobError('UPLOAD_EXPIRED')
      job.confirmedAt = new Date()
      job.nextRunAt = new Date()
      await job.save()
    }
    return publicJob(job)
  }

  async function retry(job) {
    if (!publicJob(job).canRetry) throw new JobError('CANNOT_RETRY')
    job.status = job.failedStage
    job.attempts = 0
    job.error = undefined
    job.nextRunAt = new Date()
    if (job.startedAt) job.startedAt = new Date()
    await job.save()
    return publicJob(job)
  }

  async function extractCaptions(job) {
    if (!['COMPLETED', 'EXTRACTING'].includes(job.status)) {
      throw new JobError('JOB_ACTIVE')
    }
    if (job.status !== 'EXTRACTING' && !job.recipe?.title) {
      job.status = 'EXTRACTING'
      job.attempts = 0
      job.error = undefined
      job.startedAt = new Date()
      job.nextRunAt = new Date()
      await job.save()
    }
    return publicJob(job)
  }

  async function remove(job) {
    if (['TRANSCRIBING', 'EXTRACTING', 'UPLOADED'].includes(job.status) ||
        (job.status === 'UPLOADING' && job.confirmedAt)) throw new JobError('JOB_ACTIVE')
    // Never forget the keys if AWS denies cleanup. A subsequent DELETE can resume.
    job.status = 'DELETING'
    job.transcript = undefined
    job.recipe = undefined
    await job.save()
    await storage.remove(job)
    if (job.submitted) {
      await worker('delete', job)
      job.submitted = false
      job.startedAt = undefined
      await job.save()
    }
    await job.deleteOne()
  }

  async function processOne() {
    // A single local runner handles one active remote job at a time. Resume it after restarts.
    let job = await Job.findOne({ ...scope, status: { $in: ['TRANSCRIBING', 'EXTRACTING'] } })
    if (job && job.nextRunAt > new Date()) return
    if (!job) {
      job = await Job.findOne({ ...scope, status: { $in: ['UPLOADING', 'UPLOADED'] },
        nextRunAt: { $lte: new Date() } }).sort({ nextRunAt: 1 })
    }
    if (!job) return

    try {
      if (job.status === 'UPLOADING') {
        const media = await storage.verify(job)
        job.duration = typeof media === 'number' ? media : media.duration
        job.hasAudio = typeof media === 'number' ? true : Boolean(media.hasAudio)
        job.status = 'UPLOADED'
        job.nextRunAt = new Date()
      } else {
        if (job.startedAt && Date.now() - job.startedAt.getTime() > 30 * minute) {
          throw new JobError('TRANSCRIPTION_TIMEOUT')
        }
        job.startedAt ??= new Date()
        if (job.status === 'EXTRACTING' || job.hasAudio === false) {
          const result = await worker('captions', job)
          if (result.status === 'FAILED') throw new JobError('TRANSCRIPTION_FAILED')
          if (result.status === 'COMPLETED') {
            job.recipe = result.recipe
            job.transcript ??= { text: '', words: [] }
            job.status = 'COMPLETED'
            job.nextRunAt = undefined
          } else {
            job.status = 'EXTRACTING'
            job.nextRunAt = new Date(Date.now() + Math.min(config.pollMs, 3000))
          }
        } else {
          const result = await worker(job.submitted ? 'poll' : 'start', job)
          job.submitted = true
          if (result.status === 'FAILED') throw new JobError('TRANSCRIPTION_FAILED')
          if (result.status === 'COMPLETED') {
            job.transcript = result.transcript
            const hasSpeech = Boolean(result.transcript?.words?.length || result.transcript?.text?.trim())
            if (hasSpeech) {
              job.status = 'COMPLETED'
              job.nextRunAt = undefined
            } else {
              job.status = 'EXTRACTING'
              job.nextRunAt = new Date()
            }
          } else {
            job.status = 'TRANSCRIBING'
            job.nextRunAt = new Date(Date.now() + config.pollMs)
          }
        }
      }
      job.attempts = 0
    } catch (error) {
      const code = errorCode(error)
      job.attempts++
      if ((error.retryable || code === 'SERVICE_UNAVAILABLE') && job.attempts < 3) {
        job.nextRunAt = new Date(Date.now() + 2000 * 2 ** job.attempts)
      } else {
        job.failedStage = job.status
        job.error = code
        job.status = 'FAILED'
        job.nextRunAt = undefined
      }
    }
    await job.save()
  }

  function run() {
    let stopped = false
    let timer
    async function tick() {
      try {
        await processOne()
      } catch {
        console.error('Job runner could not persist progress. Check MongoDB.')
      }
      if (!stopped) timer = setTimeout(tick, 1500)
    }
    tick()
    return () => { stopped = true; clearTimeout(timer) }
  }

  return {
    find, reserve, confirm, retry, extractCaptions, remove, run, processOne,
    recent: () => Job.find(scope).select('-transcript -recipe.ingredients -recipe.steps -recipe.note').sort({ createdAt: -1 }).limit(20),
  }
}
