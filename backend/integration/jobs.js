// Uses only the local MongoDB server and an isolated, temporary test database.
import test from 'node:test'
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { once } from 'node:events'
import mongoose from 'mongoose'
import { createApp } from '../src/app.js'
import { readConfig } from '../src/config/env.js'
import Job from '../src/models/ProcessingJob.js'
import { jobService, publicJob } from '../src/services/jobs.js'
import { JobError } from '../src/services/uploads.js'

const config = readConfig({
  APP_MODE: 'aws', S3_BUCKET_NAME: 'test-bucket',
  DEV_ACCESS_TOKEN: randomBytes(32).toString('hex'), WORKER_TOKEN: randomBytes(32).toString('hex'),
})
const meta = { size: 222, language: 'hi-IN', sha256: 'a'.repeat(64), type: 'video/mp4' }

test('protected upload, queue, recovery, cache, isolation and cleanup', async t => {
  const db = 'andaaz_test_' + randomBytes(10).toString('hex')
  await mongoose.connect('mongodb://127.0.0.1:27017/' + db, { serverSelectionTimeoutMS: 3000 })
  t.after(async () => {
    if (mongoose.connection.name === db) await mongoose.connection.dropDatabase()
    await mongoose.disconnect()
  })
  await Job.init()
  let signed = 0
  let deleted = 0
  let blocked = true
  const actions = []
  const storage = {
    sign() { signed++; return { fields: {} } },
    verify() { return 12 },
    remove() { deleted++ },
  }
  const worker = async action => {
    actions.push(action)
    if (action === 'start') return { status: 'IN_PROGRESS' }
    if (action === 'delete') return { status: 'DELETED' }
    return { status: 'COMPLETED', transcript: { text: 'घी', words: [{ text: 'घी', start: 1, end: 2 }] } }
  }
  const jobs = jobService({ ...config, pollMs: 0 }, storage, worker)
  const app = createApp(config, jobs, async () => { if (blocked) throw new JobError('TRANSCRIBE_POLICY') })
  const server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => server.close())
  async function api(path, method = 'GET', data, authorised = true) {
    const response = await fetch('http://127.0.0.1:' + server.address().port + '/api/jobs' + path, {
      method, headers: { 'Content-Type': 'application/json', Authorization: authorised ? 'Bearer ' + config.accessToken : '' },
      body: JSON.stringify(data),
    })
    return { status: response.status, data: response.status === 204 ? null : await response.json() }
  }
  assert.equal((await api('/uploads', 'POST', meta, false)).status, 401)
  assert.equal((await api('/uploads', 'POST', meta)).status, 403)
  assert.equal(signed, 0)
  blocked = false
  const upload = await api('/uploads', 'POST', { ...meta, family: 'other' })
  assert.equal(upload.status, 201)
  const path = '/' + upload.data.job.id
  const other = jobService({ ...config, family: 'other' }, storage, worker)
  assert.equal(await other.find(upload.data.job.id), null)
  assert.equal((await api(path + '/confirm', 'POST')).status, 202)
  assert.equal((await api(path + '/confirm', 'POST')).status, 202)
  await jobs.processOne()
  assert.equal((await api(path)).data.status, 'UPLOADED')
  await jobs.processOne()
  assert.equal((await api(path)).data.status, 'TRANSCRIBING')
  assert.equal((await api(path, 'DELETE')).status, 409)
  const restarted = jobService(config, storage, worker)
  await restarted.processOne()
  assert.equal((await api(path)).data.transcript.words[0].text, 'घी')
  blocked = true
  assert.equal((await api('/uploads', 'POST', meta)).data.job.status, 'COMPLETED')
  assert.equal(signed, 1)
  assert.equal((await api(path, 'DELETE')).status, 204)
  assert.deepEqual(actions, ['start', 'poll', 'delete'])
  assert.equal(deleted, 1)
  assert.equal((await api(path)).status, 404)

  const denied = jobService(config, storage, async () => { throw new JobError('AWS_ACCESS') })
  const next = await denied.reserve(meta, async () => {})
  const id = next.job.id
  await denied.confirm(await denied.find(id))
  await denied.processOne()
  await denied.processOne()
  assert.equal((await denied.find(id)).error, 'AWS_ACCESS')
  await jobs.retry(await jobs.find(id))
  await jobs.processOne()
  assert.equal((await jobs.find(id)).status, 'TRANSCRIBING')
  await Job.deleteOne({ _id: id })

  // Silent video without an audio track skips Transcribe and extracts on-screen captions.
  const silentActions = []
  const noAudioStorage = {
    sign() { return { fields: {} } },
    verify() { return { duration: 15, hasAudio: false } },
    remove() {},
  }
  const captionWorker = async action => {
    silentActions.push(action)
    if (action === 'captions' && silentActions.length === 1) return { status: 'IN_PROGRESS' }
    if (action === 'captions') {
      return {
        status: 'COMPLETED',
        recipe: {
          title: 'Caption recipe draft',
          source: 'Automatic caption reading',
          ingredients: [{ text: '2 tsp ghee', time: 4 }],
          steps: [{ text: 'Mix well', time: 10 }],
          note: 'Check captions.',
        },
      }
    }
    return { status: 'COMPLETED', transcript: { text: '', words: [] } }
  }
  const silentJobs = jobService({ ...config, pollMs: 0 }, noAudioStorage, captionWorker)
  const silentMeta = { size: 333, language: 'hi-IN', sha256: 'b'.repeat(64), type: 'video/mp4' }
  const silentCreated = await silentJobs.reserve(silentMeta, async () => {})
  const silentId = silentCreated.job.id
  await silentJobs.confirm(await silentJobs.find(silentId))
  await silentJobs.processOne()
  assert.equal((await silentJobs.find(silentId)).status, 'UPLOADED')
  await silentJobs.processOne()
  assert.equal((await silentJobs.find(silentId)).status, 'EXTRACTING')
  await silentJobs.processOne()
  const completedSilent = publicJob(await silentJobs.find(silentId), true)
  assert.equal(completedSilent.status, 'COMPLETED')
  assert.equal(completedSilent.recipe.ingredients[0].text, '2 tsp ghee')
  await silentJobs.remove(await silentJobs.find(silentId))
  assert.deepEqual(silentActions, ['captions', 'captions'])

  // Video with an audio track that has no speech falls back to caption extraction.
  const mutedActions = []
  const mutedWorker = async action => {
    mutedActions.push(action)
    if (action === 'start') return { status: 'COMPLETED', transcript: { text: '', words: [] } }
    if (action === 'captions') {
      return {
        status: 'COMPLETED',
        recipe: {
          title: 'Caption recipe draft',
          source: 'Automatic caption reading',
          ingredients: [{ text: '1 cup flour', time: 1 }],
          steps: [{ text: 'Knead soft dough', time: 6 }],
          note: 'Check captions.',
        },
      }
    }
    return { status: 'DELETED' }
  }
  const mutedJobs = jobService({ ...config, pollMs: 0 }, storage, mutedWorker)
  const mutedMeta = { size: 444, language: 'hi-IN', sha256: 'c'.repeat(64), type: 'video/mp4' }
  const mutedCreated = await mutedJobs.reserve(mutedMeta, async () => {})
  const mutedId = mutedCreated.job.id
  await mutedJobs.confirm(await mutedJobs.find(mutedId))
  await mutedJobs.processOne()
  await mutedJobs.processOne()
  assert.equal((await mutedJobs.find(mutedId)).status, 'EXTRACTING')
  await mutedJobs.processOne()
  const completedMuted = await mutedJobs.find(mutedId)
  assert.equal(completedMuted.status, 'COMPLETED')
  assert.equal(completedMuted.recipe.steps[0].text, 'Knead soft dough')
  assert.deepEqual(mutedActions, ['start', 'captions'])
})
