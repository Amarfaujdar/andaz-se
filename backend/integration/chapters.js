import express from 'express'
import { community } from '../src/routes/community.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash, randomUUID } from 'node:crypto'
import mongoose from 'mongoose'
import { storyRoutes, voiceStory } from '../src/services/stories.js'
import { Post } from '../src/models/Community.js'

test('private playback restores, authenticates and ignores duplicate voice requests', async (t) => {
  const db = 'chapters_test_' + randomUUID().replaceAll('-', '')
  await mongoose.connect('mongodb://127.0.0.1:27017/' + db)
  t.after(async () => {
    if (mongoose.connection.name === db) await mongoose.connection.dropDatabase()
    await mongoose.disconnect()
  })
  const app = express()
  const origin = 'http://localhost'
  app.use(
    community(
      { bucket: 'test', origin, awsRegion: 'ap-southeast-2' },
      {
        identity: async (req) => ({ sub: req.get('actor'), family: req.get('actor') }),
      },
    ),
  )
  const server = app.listen(0, '127.0.0.1')
  await new Promise((resolve) => server.once('listening', resolve))
  t.after(() => server.close())
  const call = (actor, path, body) =>
    fetch('http://127.0.0.1:' + server.address().port + path, {
      method: 'POST',
      headers: { actor, origin, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
  const recipe = {
    title: 'Test family preserve',
    ingredients: ['plums'],
    steps: ['Wash plums', 'Add a pinch of salt'],
  }
  assert.equal((await call('a', '/post', { ...recipe, scope: 'public' })).status, 403)
  const created = await (await call('a', '/post', recipe)).json()
  assert.equal(created.queued, false)
  for (const action of ['open', 'assets', 'image', 'generate']) {
    assert.equal((await call('b', '/chapters', { id: created.id, action, index: 0 })).status, 404)
  }
  assert.equal((await call('a', '/chapters', { id: created.id, action: 'open' })).status, 200)
  assert.equal(
    (await call('a', '/action', { id: created.id, action: 'publishStory', consent: true })).status,
    204,
  )
  assert.equal((await call('b', '/chapters', { id: created.id, action: 'open' })).status, 200)
  const bucket = 'test',
    family = 'test',
    sub = 'alice'
  const owner = createHash('sha256')
    .update(JSON.stringify([bucket, family, sub]))
    .digest('hex')
    .slice(0, 32)
  const post = await Post.create({
    _id: randomUUID(),
    bucket,
    family,
    scope: 'family',
    author: owner,
    title: 'Sample',
    steps: ['Wash', 'Slice', 'Cook'],
  })
  let handler
  storyRoutes({ post: (path, fn) => (handler = fn) }, { bucket, production: true })
  function browser(action, revision) {
    return handler(
      { scope: { bucket, family }, me: { id: owner }, body: { action, revision, id: post.id } },
      { json: (s) => s },
    )
  }
  const voice = (intent, request = randomUUID()) =>
    voiceStory(bucket, { family, sub }, { intent, request })
  const s = await browser('open')
  assert.equal(await voice('Launch'), undefined)
  await browser('link', s.revision)
  assert.equal(
    await voiceStory(bucket, { family, sub: 'other' }, { intent: 'Launch', request: '1' }),
    undefined,
  )
  const id = randomUUID()
  await Promise.all([voice('AMAZON.NextIntent', id), voice('AMAZON.NextIntent', id)])
  await voice('AMAZON.NextIntent', id)
  assert.equal((await browser('open')).index, 1)
  await voice('AMAZON.PauseIntent')
  await voice('AMAZON.NextIntent')
  assert.equal((await browser('sync')).index, 1)
  await voice('AMAZON.ResumeIntent')
  assert.match((await voice('AMAZON.RepeatIntent')).story, /Slice/)
  assert.match((await voice('AMAZON.NextIntent')).story, /Cook/)
  assert.equal((await browser('previous', s.revision)).index, 2)
  const jump = (step) =>
    voiceStory(bucket, { family, sub }, { intent: 'JumpStepIntent', step, request: randomUUID() })
  assert.match((await jump('1')).story, /Wash/)
  assert.match((await jump('9')).story, /Choose/)
  assert.equal((await browser('sync')).index, 0)
})
