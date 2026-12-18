import { cooking, normalize } from './recipes.js'
import { Post } from '../models/Community.js'
import { randomUUID } from 'node:crypto'
import Job from '../models/ProcessingJob.js'
import { JobError } from './uploads.js'

const minute = 60_000

export function publicJob(job, includeTranscript = false) {
  return {
    id: job.id, ...(job.status==='COMPLETED' && job.publication?.id && {postId:job.publication.id}), status: job.status, language: job.language,
    createdAt: job.createdAt, duration: job.duration, error: job.error,
    hasVideo: job.hasVideo !== false,
    hasAudio: job.hasAudio !== false,
    recipeTitle: job.recipe?.title,
    canRetry: job.status === 'FAILED' && !['INVALID_MEDIA', 'TOO_LONG', 'UPLOAD_MISMATCH',
      'TRANSCRIPTION_FAILED', 'UPLOAD_EXPIRED'].includes(job.error),
    ...(includeTranscript && job.status === 'COMPLETED' && {
      transcript: job.transcript, readings: job.readings, events: job.events, revision: job.__v,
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

  async function reserve({ size, sha256, language, publication }, checkAccess) {
    const match = { ...scope, sha256, language }
    // Reading an existing transcript should continue working during a cloud outage.
    const cached = await Job.findOne(match)
    if (cached && (cached.status !== 'UPLOADING' || cached.confirmedAt)) {
      if (publication && (cached.publication?.visibility !== publication.visibility ||
          cached.publication?.author !== publication.author)) throw new JobError('ALREADY_UPLOADED')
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
        $setOnInsert: { _id: randomUUID().replaceAll('-', ''), size,
          ...(publication && {publication:{...publication,id:randomUUID()}}) },
      }, { upsert: true, returnDocument: 'after' })
    } catch (error) {
      if (error.code !== 11000) throw error
      job = await Job.findOne(match)
    }
    if (job.publication?.visibility !== publication?.visibility || job.publication?.author !== publication?.author)
      throw new JobError('UPLOAD_MISMATCH')
    if (job.size !== size) throw new JobError('UPLOAD_MISMATCH')
    if (job.status !== 'UPLOADING' || job.confirmedAt) return { job: publicJob(job) }
    if (publication) {
      await cooking(config,'uploads/'+job.id,'PUT',{recipeId:job.publication.id,
        owner:publication.author,visibility:publication.visibility})
    }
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

  // Atomically reserve a manual inference across replicas. Never automatically retry a paid call.
  async function infer(job, action, field) {
    if (job.status !== 'COMPLETED') throw new JobError('JOB_ACTIVE')
    if(job.hasVideo===false && action!=='recipe')throw new JobError('INVALID_MEDIA')
    if (action === 'combined' && job.events?.length) return publicJob(job,true)
    if (field === 'recipe' && !job.transcript?.words?.length) throw new JobError('INVALID_TRANSCRIPT')
    if (field === 'recipe' ? (job.recipe?.ingredients?.length || job.recipe?.steps?.length) : job.events?.length) return publicJob(job, true)
    const leaseUntil = new Date(Date.now() + 240000)
    const lock = await Job.updateOne({ ...scope, _id: job.id, status: 'COMPLETED', __v: job.__v,
      $or: [{ leaseUntil: null }, { leaseUntil: { $lte: new Date() } }] }, { $set: { leaseUntil } })
    if (!lock.modifiedCount) throw new JobError('JOB_ACTIVE')
    try {
      const result = await worker(action, job)
      const updated = await Job.findOneAndUpdate({ ...scope, _id: job.id, __v: job.__v, leaseUntil },
        { $set: action === 'combined' ? result : { [field]: result }, $unset: { leaseUntil: 1 }, $inc: { __v: 1 } }, { returnDocument: 'after' })
      if (!updated) throw new JobError('STALE_REVIEW')
      return publicJob(updated, true)
    } finally {
      await Job.updateOne({ ...scope, _id: job.id, leaseUntil }, { $unset: { leaseUntil: 1 } })
    }
  }
  const translating = new Map()
  async function english(job) {
    if(job.status !== 'COMPLETED' || job.language !== 'hi-IN' || !job.transcript?.words?.length)
      throw new JobError('INVALID_TRANSCRIPT')
    if(job.english?.length) return {segments:job.english}
    if(!translating.has(job.id)){
      const task=worker('english',job).then(async segments=>{
        const saved=await Job.updateOne({...scope,_id:job.id,status:'COMPLETED'},{$set:{english:segments}},{timestamps:false})
        if(!saved.matchedCount)throw new JobError('JOB_NOT_FOUND')
        return {segments}
      }).finally(()=>translating.delete(job.id))
      translating.set(job.id,task)
    }
    return translating.get(job.id)
  }
  const combined = job => infer(job,'combined','recipe')
  const draft = job => infer(job, 'recipe', 'recipe')
  async function motion(job) {
    if (job.status !== 'COMPLETED') throw new JobError('JOB_ACTIVE')
    return worker('motion', job)
  }
  const visual = job => infer(job, 'visual', 'events')

  async function memory(job) {
    const ingredients = new Set((job.events || []).map(e => e.ingredient?.trim().toLowerCase()).filter(Boolean))
    if (!ingredients.size) return []
    const previous = await Job.find({ ...scope, status: 'COMPLETED', _id: { $ne: job.id },
      'events.confirmed': { $type: 'string' } }).sort({ updatedAt: -1 }).limit(50).select('recipe.title events')
    return previous.flatMap(other => other.events.filter(e => e.confirmed &&
      ingredients.has(e.ingredient?.trim().toLowerCase())).map(e => ({
      title: other.recipe?.title, ingredient: e.ingredient, action: e.action, confirmed: e.confirmed,
    }))).slice(0, 10)
  }

  async function review(job, body) {
    if (job.leaseUntil > new Date()) throw new JobError('JOB_ACTIVE')
    if (job.status !== 'COMPLETED' || body?.revision !== job.__v) throw new JobError('STALE_REVIEW')
    const clean = (text, limit) => {
      if (typeof text !== 'string' || !text.trim() || text.length > limit) throw new JobError('INVALID_REVIEW')
      return text.trim()
    }
    function lines(items) {
      if (!Array.isArray(items) || items.length > 100) throw new JobError('INVALID_REVIEW')
      return items.map(item => {
        if (!Number.isFinite(item?.time) || item.time < 0 || item.time > job.duration) throw new JobError('INVALID_REVIEW')
        return { time: item.time, text: clean(item.text, 300) }
      })
    }
    const ingredients = lines(body.ingredients)
    const steps = lines(body.steps)
    if (!ingredients.length && !steps.length) throw new JobError('INVALID_REVIEW')
    job.recipe = { title: clean(body.title, 100), ingredients, steps, source: 'Family recipe',
      note: 'Edited by your family. Visual estimates are shown separately.' }
    for (const [i, event] of (job.events || []).entries()) {
      event.confirmed = body.confirmations?.[i] ? clean(body.confirmations[i], 100) : undefined
    }
    await job.save()
    return publicJob(job, true)
  }

  async function remove(job) {
    if (job.leaseUntil > new Date()) throw new JobError('JOB_ACTIVE')
    job.events = undefined
    job.readings = undefined
    if (['TRANSCRIBING', 'EXTRACTING', 'PUBLISHING', 'UPLOADED'].includes(job.status) ||
        (job.status === 'UPLOADING' && job.confirmedAt)) throw new JobError('JOB_ACTIVE')
    // Never forget the keys if AWS denies cleanup. A subsequent DELETE can resume.
    job.status = 'DELETING'
    job.english = undefined
    job.transcript = undefined
    job.recipe = undefined
    await job.save()
    if (job.publication?.id) {
      await cooking(config,'recipes/'+job.publication.id,'DELETE')
      await cooking(config,'uploads/'+job.id,'DELETE')
    }
    await Post.deleteMany({ ...scope, job: job.id })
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
    // A new lease invalidates saves by stale runners through optimistic concurrency.
    const now = new Date()
    const job = await Job.findOneAndUpdate({
      ...scope, status: { $in: ['UPLOADING', 'UPLOADED', 'TRANSCRIBING', 'EXTRACTING', 'PUBLISHING'] },
      nextRunAt: { $lte: now }, $or: [{ leaseUntil: null }, { leaseUntil: { $lte: now } }],
    }, { $set: { leaseUntil: new Date(Date.now() + 120000) }, $inc: { __v: 1 } },
    { sort: { nextRunAt: 1 }, returnDocument: 'after' })
    if (!job) return

    try {
      const publishing = job.status === 'PUBLISHING'
      if (publishing) {
        const {author, visibility, id} = job.publication
        const draft = job.recipe?.steps?.length ? job.recipe : await worker('recipe', job)
        if (!draft.steps.length) throw new JobError('INVALID_RECIPE')
        const post = { ...scope, _id:id, author, scope:visibility, job:job.id, structured:true,
          title:draft.title, ingredients:draft.ingredients.map(i=>i.text), steps:draft.steps.map(s=>s.text),
          times:draft.steps.map(s=>s.time), cover:'6', media:false, memory:'', kind:'recipe' }
        const recipe = normalize({...post,id,duration:job.duration,
          source:job.transcript?.words?.length?'transcript':'vision'})
        await cooking(config,'recipes/'+id,'PUT',recipe)
        await Post.updateOne({_id:id,...scope},{$setOnInsert:post},{upsert:true})
        job.recipe = draft
        job.status = 'COMPLETED'
        job.nextRunAt = undefined
      } else if (job.status === 'UPLOADING') {
        const media = await storage.verify(job)
        job.duration = typeof media === 'number' ? media : media.duration
        job.hasVideo = media.hasVideo !== false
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
            if (hasSpeech || job.hasVideo===false) {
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
      if (!publishing && job.status === 'COMPLETED' && job.publication?.id) {
        job.status = 'PUBLISHING'
        job.nextRunAt = new Date()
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
    job.leaseUntil = undefined
    await job.save()
    if (config.production) console.log(JSON.stringify({ stage: job.status, attempts: job.attempts, error: job.error }))
  }

  function run() {
    let stopped = false
    let timer
    async function tick() {
      try {
        if (config.production) {
          const due = await Job.findOne({ bucket: config.bucket, nextRunAt: { $lte: new Date() },
            status: { $in: ['UPLOADING', 'UPLOADED', 'TRANSCRIBING', 'EXTRACTING', 'PUBLISHING'] },
            $or: [{ leaseUntil: null }, { leaseUntil: { $lte: new Date() } }] }).sort({ nextRunAt: 1 }).select('family')
          if (due) await config.forFamily(due.family).processOne()
        } else await processOne()
      } catch {
        console.error('Job runner could not persist progress. Check MongoDB.')
      }
      if (!stopped) timer = setTimeout(tick, 1500)
    }
    tick()
    return () => { stopped = true; clearTimeout(timer) }
  }

  return {
    find, reserve, confirm, retry, extractCaptions, draft, english, combined, visual, motion, review, memory, remove, run, processOne,
    recent: () => Job.find(scope).select('-transcript -english -readings -events -recipe.ingredients -recipe.steps -recipe.note').sort({ createdAt: -1 }).limit(20),
  }
}
