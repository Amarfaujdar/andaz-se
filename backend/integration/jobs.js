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
    if (action === 'combined') return {
      recipe: {title:'Fusion test',ingredients:[{text:'ingredient',time:1,review:true}],steps:[{text:'Method',time:1,end:2,quote:'source'}]},
      events:[{action:'Visible cue',time:2,stepIndex:0}]
    }
    if (action === 'visual') return [{ time: 2, action: 'Stir', estimate: '1 pinch' }]
    if (action === 'recipe') return { title: 'Test', ingredients: [], steps: [{ text: 'test', time: 1 }] }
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
  await Promise.all([jobs.processOne(), jobService({ ...config, pollMs: 0 }, storage, worker).processOne()])
  assert.equal((await api(path)).data.status, 'TRANSCRIBING')
  assert.equal((await api(path, 'DELETE')).status, 409)
  const restarted = jobService(config, storage, worker)
  await restarted.processOne()
  assert.equal((await api(path)).data.transcript.words[0].text, 'घी')
  const alternate = 'b'.repeat(32)
  const original = await Job.findById(upload.data.job.id).lean()
  await Job.create({...original,_id:alternate,sha256:'c'.repeat(64),recipe:{title:'Empty captions',ingredients:[],steps:[]}})
  const fusion = await api('/'+alternate+'/combined','POST')
  assert.equal(fusion.status,200)
  assert.equal(fusion.data.recipe.steps[0].quote,'source')
  assert.equal(fusion.data.events[0].stepIndex,0)
  assert.equal(fusion.data.recipe.ingredients[0].review,true)
  const cachedFusion=await api('/'+alternate+'/combined','POST')
  assert.deepEqual(cachedFusion.data.recipe,fusion.data.recipe)
  await Job.deleteOne({_id:alternate})
  const drafts = await Promise.all([api(path + '/recipe', 'POST'), api(path + '/recipe', 'POST')])
  const draft = drafts.find(r => r.status === 200)
  assert.ok(drafts.every(r => [200, 409].includes(r.status)))
  assert.equal(draft.data.recipe.title, 'Test')
  assert.equal((await api(path + '/recipe', 'POST')).data.recipe.steps[0].time, 1)
  const scan = await api(path + '/visual', 'POST')
  assert.equal(scan.data.events[0].time, 2)
  assert.equal((await api(path + '/visual', 'POST')).data.events.length, 1)
  const review = { revision: scan.data.revision, title: 'Family dal', ingredients: [],
    confirmations: ['2 pinches'], steps: [{ time: 2, text: 'Stir well' }] }
  assert.equal((await api(path + '/review', 'PUT', { ...review, steps: [{ time: 99, text: 'bad' }] })).status, 409)
  assert.equal((await api(path + '/review', 'PUT', review)).data.events[0].confirmed, '2 pinches')
  assert.equal((await api(path + '/review', 'PUT', review)).status, 409)
  assert.equal((await api(path)).data.recipe.title, 'Family dal')
  const otherServer = createApp({ ...config, family: 'other' }, other).listen(0,'127.0.0.1')
  await once(otherServer,'listening')
  t.after(() => otherServer.close())
  async function social(host, path = '', data) {
    return fetch('http://127.0.0.1:' + host.address().port + '/api/community' + path, {
      method: data ? 'POST' : 'GET', headers: { Authorization: 'Bearer ' + config.accessToken, 'Content-Type':'application/json' },
      body: data && JSON.stringify(data),
    })
  }
  const source = { job:upload.data.job.id }
  assert.equal((await social(server,'/post',{...source,scope:'public'})).status,403)
  assert.equal((await social(server,'/post',{...source,media:true})).status,403)
  const saved = await (await social(server,'/post',source)).json()
  assert.equal((await (await social(otherServer)).json()).posts.length,0)
  assert.equal((await social(otherServer,'/video/'+saved.id)).status,404)
  assert.equal((await social(otherServer,'/post',source)).status,409)
  assert.equal((await social(server,'/post',{...source,parent:saved.id,scope:'public',consent:true})).status,403)
  const shared = await (await social(server,'/post',{...source,scope:'public',consent:true})).json()
  assert.equal((await (await social(server,'/cook',{id:shared.id,action:'start'})).json()).host,true)
  assert.equal((await (await social(otherServer,'/cook',{id:shared.id,action:'join'})).json()).live,false)
  assert.equal((await (await social(server,'/cook',{id:shared.id,action:'stop'})).json()).live,false)
  const foreignFeed = await (await social(otherServer)).json()
  assert.equal(foreignFeed.posts.length,1)
  assert.equal(foreignFeed.posts[0].job,undefined)
  assert.equal((await social(otherServer,'/action',{action:'delete',id:shared.id})).status,403)
  assert.equal((await social(otherServer,'/action',{action:'like',id:shared.id,on:true})).status,204)
  assert.equal((await social(otherServer,'/action',{action:'message',id:foreignFeed.posts[0].author,text:'hello'})).status,204)
  assert.equal((await (await social(server)).json()).messages[0].body,'hello')
  assert.equal((await social(server,'/action',{action:'private',id:shared.id})).status,204)
  assert.equal((await (await social(otherServer)).json()).posts.length,0)
  const reading = { offset: 2, grams: 15, capturedAt: Date.now() }
  assert.equal((await api(path + '/simulate', 'POST', reading, false)).status, 401)
  assert.equal((await api(path + '/simulate', 'POST', { ...reading, offset: 99 })).status, 400)
  assert.equal((await api(path + '/simulate', 'POST', reading)).data.readings[0].simulated, true)
  assert.equal((await api(path + '/simulate', 'POST', reading)).status, 400)
  const { voiceRecipe, recordReading } = await import('../src/services/kitchen.js')
  const foreign = { ...config, family: 'other' }
  assert.equal(await voiceRecipe(foreign, upload.data.job.id), null)
  assert.equal(await recordReading(foreign, upload.data.job.id, reading, 'sensor-test'), false)
  assert.equal(await recordReading(config, upload.data.job.id, reading, 'sensor-test'), true)
  assert.equal((await api('/voice?id=' + upload.data.job.id)).data.response.outputSpeech.text, 'Family dal. Step 1 of 1. Stir well')
  blocked = true
  assert.equal((await api('/uploads', 'POST', meta)).data.job.status, 'COMPLETED')
  assert.equal(signed, 1)
  assert.equal((await api(path, 'DELETE')).status, 204)
  assert.deepEqual(actions, ['start', 'poll', 'combined', 'recipe', 'visual', 'delete'])
  assert.equal((await (await social(server)).json()).posts.length,0)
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

  // Exercise the same HTTP and Mongo flow with only AWS and the worker replaced.
  const records = new Map()
  const originalFetch = globalThis.fetch
  t.mock.method(globalThis,'fetch',async (url,opts) => {
    if (!url.startsWith(config.workerUrl+'/internal/')) return originalFetch(url,opts)
    if (opts.method==='PUT') records.set(url,JSON.parse(opts.body))
    if (opts.method==='DELETE') records.delete(url)
    return Response.json(records.get(url) || {})
  })
  const cloud = {...config,recipeTable:'test',pollMs:0}
  const auto = jobService(cloud,storage,worker)
  const kitchen = createApp(cloud,auto,async()=>{}).listen(0,'127.0.0.1')
  await once(kitchen,'listening')
  t.after(()=>kitchen.close())
  const origin = 'http://127.0.0.1:'+kitchen.address().port+'/api'
  const headers = {Authorization:'Bearer '+config.accessToken,'Content-Type':'application/json'}
  const send = (path,data)=>fetch(origin+path,{headers,method:'POST',body:JSON.stringify(data)})
  const clip = {...meta,sha256:'f'.repeat(64)}
  assert.equal((await send('/jobs/uploads',{...clip,visibility:'public'})).status,403)
  const result = await send('/jobs/uploads',{...clip,visibility:'family'})
  assert.equal(result.status,201)
  const {job} = await result.json()
  assert.equal((await send('/jobs/'+job.id+'/confirm',{})).status,202)
  for (let n=0;n<4;n++) await auto.processOne()
  const ready = await auto.find(job.id)
  assert.equal(ready.status,'COMPLETED')
  const {postId} = publicJob(ready)
  const feed = await (await fetch(origin+'/community',{headers})).json()
  assert.equal(feed.posts.find(p=>p.id===postId).scope,'family')
  const recipeUrl = origin+'/recipes/'+postId
  assert.equal((await fetch(recipeUrl)).status,404)
  const recipe = await (await fetch(recipeUrl,{headers})).json()
  assert.equal(recipe.steps[0].startTimeSec,1)
  assert.equal(recipe.visibility,'family')
  await auto.remove(ready)
  assert.equal(records.size,0)
  assert.equal((await fetch(recipeUrl,{headers})).status,404)
})
