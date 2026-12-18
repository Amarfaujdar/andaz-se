import mongoose from 'mongoose'
import { createHash, randomUUID } from 'node:crypto'
import { S3Client, GetObjectCommand, PutObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3'
import { Post } from '../models/Community.js'

const hash = (...parts) => createHash('sha256').update(JSON.stringify(parts)).digest('hex').slice(0, 32)
const version = (p) => hash(p.title, p.ingredients, p.steps)
const Art = mongoose.model(
  'ChapterArt',
  new mongoose.Schema(
    {
      _id: String,
      bucket: String,
      post: String,
      version: String,
      index: Number,
      status: String,
      attempts: Number,
      metadata: Object,
      key: String,
      error: String,
      started: Date,
      lease: String,
    },
    { timestamps: true },
  ),
)
const Playback = mongoose.model(
  'StoryPlayback',
  new mongoose.Schema({
    _id: String,
    post: String,
    version: String,
    index: Number,
    paused: Boolean,
    linked: Boolean,
    revision: Number,
    replay: Number,
    requests: [String],
    expires: { type: Date, expires: 0 },
  }),
)
const expiry = () => new Date(Date.now() + 7200000)
const state = (s) => ({
  index: s.index,
  linked: s.linked,
  paused: s.paused,
  revision: s.revision,
  replay: s.replay,
})
const intents = new Map([
  ['AMAZON.NextIntent', 'next'],
  ['AMAZON.PreviousIntent', 'previous'],
  ['AMAZON.RepeatIntent', 'repeat'],
  ['AMAZON.StartOverIntent', 'start'],
  ['AMAZON.ResumeIntent', 'resume'],
  ['AMAZON.PauseIntent', 'pause'],
])

export function change(s, action, count, target) {
  const result = { index: s.index, paused: s.paused, linked: s.linked, replay: s.replay }
  switch (action) {
    case 'jump':
      if (s.paused || !Number.isInteger(target) || target < 0 || target >= count) return null
      result.index = target
      break
    case 'next':
      if (!s.paused) result.index = Math.min(count - 1, s.index + 1)
      break
    case 'previous':
      if (!s.paused) result.index = Math.max(0, s.index - 1)
      break
    case 'pause':
      result.paused = true
      break
    case 'resume':
      result.paused = false
      break
    case 'repeat':
      result.replay++
      break
    case 'link':
      result.linked = true
      break
    case 'unlink':
      result.linked = false
      break
    case 'start':
      result.index = 0
      result.paused = false
      break
    default:
      return null
  }
  return result
}
async function advance(s, p, action, request, target) {
  const patch = change(s, action, p.steps.length, target)
  if (!patch) return s
  const update = { $set: { ...patch, expires: expiry() }, $inc: { revision: 1 } }
  if (request) update.$push = { requests: { $each: [request], $slice: -100 } }
  const filter = { _id: s.id, post: p.id, version: s.version, revision: s.revision }
  if (request) filter.requests = { $ne: request }
  return (
    (await Playback.findOneAndUpdate(filter, update, { returnDocument: 'after' })) ||
    Playback.findOne({ _id: s.id, post: p.id, version: s.version })
  )
}
export async function voiceStory(bucket, { family, sub }, { intent, request, step }) {
  if (!sub || !intent || typeof request !== 'string' || !request) return
  const owner = hash(bucket, family, sub)
  let s = await Playback.findOne({ _id: owner, linked: true, expires: { $gt: new Date() } })
  if (!s) return
  const p = await Post.findOne({ _id: s.post, bucket, $or: [{ family }, { scope: 'public' }] })
  if (!p || version(p) !== s.version) return
  const jump = intent === 'JumpStepIntent'
  if (jump && (!/^\d+$/.test(step) || Number(step) < 1 || Number(step) > p.steps.length))
    return { story: 'Choose a step from 1 to ' + p.steps.length + '.' }
  s = await advance(s, p, jump ? 'jump' : intents.get(intent), request, Number(step) - 1)
  if (!s) return
  return {
    story:
      intent === 'IngredientsIntent'
        ? p.ingredients.join('. ') || 'No ingredients listed.'
        : s.paused
          ? 'Paused. Say resume to continue.'
          : p.title + '. Step ' + (s.index + 1) + ' of ' + p.steps.length + '. ' + p.steps[s.index],
  }
}

async function worker(config, body) {
  const response = await fetch(config.workerUrl + '/internal/art', {
    method: body ? 'POST' : 'GET',
    headers: { Authorization: 'Bearer ' + config.workerToken, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(body ? 240000 : 5000),
    redirect: 'error',
  })
  const data = await response.json()
  if (!response.ok) throw Error(data.detail)
  return data
}
export async function queue(config, p, indexes, replace = false) {
  if (!indexes.length || indexes.length > 12 || !(await worker(config)).enabled) return false
  const v = version(p)
  for (const index of [...indexes].sort(
    (a, b) => Number(b === p.steps.length - 1) - Number(a === p.steps.length - 1),
  )) {
    const _id = hash(config.bucket, p.id, v, index)
    const fields = {
      bucket: config.bucket,
      post: p.id,
      version: v,
      index,
      status: 'queued',
      attempts: 0,
    }
    await Art.updateOne({ _id }, { $setOnInsert: fields }, { upsert: true })
    if (replace)
      await Art.updateOne(
        { _id, status: { $in: ['failed', 'ready'] }, attempts: { $lt: 3 } },
        { $set: { status: 'queued' }, $unset: { error: 1 } },
      )
  }
  return true
}
export function runArt(config) {
  const s3 = new S3Client({ region: config.awsRegion, profile: config.profile })
  const Bucket = config.bucket
  let busy = false
  async function tick() {
    if (busy) return
    busy = true
    try {
      await Art.updateMany(
        { bucket: Bucket, status: 'working', started: { $lt: new Date(Date.now() - 300000) } },
        { $set: { status: 'failed', error: 'Interrupted. Check provider billing before retrying.' } },
      )
      const lease = randomUUID()
      const a = await Art.findOneAndUpdate(
        { bucket: Bucket, status: 'queued', attempts: { $lt: 3 } },
        { $set: { status: 'working', started: new Date(), lease }, $inc: { attempts: 1 } },
        { sort: { createdAt: 1 }, returnDocument: 'after' },
      )
      if (!a) return
      const match = { _id: a.id, lease, status: 'working' }
      try {
        const p = await Post.findOne({ _id: a.post, bucket: Bucket })
        if (!p || version(p) !== a.version) throw Error('RECIPE_CHANGED')
        const { metadata, webp } = await worker(config, {
          title: p.title,
          ingredients: p.ingredients,
          steps: p.steps,
          index: a.index,
        })
        const image = Buffer.from(webp, 'base64')
        if (image.toString('ascii', 8, 12) !== 'WEBP' || image.length > 3000000)
          throw Error('INVALID_IMAGE')
        const Key = 'results/' + p.family + '/illustrations/' + a.id + '/' + lease + '.webp'
        await s3.send(new PutObjectCommand({ Bucket, Key, Body: image, ContentType: 'image/webp' }))
        const saved = await Art.updateOne(match, {
          $set: { status: 'ready', metadata: { ...metadata, recipeId: p.id, stepId: a.id }, key: Key },
        })
        const stale = saved.modifiedCount ? a.key : Key
        if (stale) await s3.send(new DeleteObjectCommand({ Bucket, Key: stale }))
      } catch (e) {
        const error = /^(BEDROCK_|IMAGE_|ILLUSTRATION_|INVALID_|RECIPE_)[A-Za-z_0-9]{1,60}$/.test(
          e.message,
        )
          ? e.message
          : e.name
        await Art.updateOne(match, { $set: { status: 'failed', error } })
      }
    } catch {
      console.warn('Illustration queue temporarily unavailable')
    } finally {
      busy = false
    }
  }
  const timer = setInterval(tick, 3000)
  return () => clearInterval(timer)
}

export async function discardArt(s3, bucket, id) {
  const assets = await Art.find({ bucket, post: id }).lean()
  await Promise.all(
    assets.map(async (asset) => {
      if (asset.key) await s3.send(new DeleteObjectCommand({ Bucket: bucket, Key: asset.key }))
      await Art.deleteOne({ _id: asset._id })
    }),
  )
  await Playback.deleteMany({ post: id })
}

export function storyRoutes(r, config, s3) {
  const bucket = config.bucket
  r.post('/art-provider', async (req, res) =>
    res.json(await worker(config).catch(() => ({ enabled: false }))),
  )
  r.post('/chapters', async ({ body, scope, me }, res) => {
    const { id, action, index } = body
    if (typeof id !== 'string') return res.sendStatus(400)
    const p = await Post.findOne({ ...scope, _id: id })
    if (!p?.steps?.length) return res.sendStatus(404)
    const v = version(p),
      filter = { bucket, post: id, version: v }
    if (action === 'generate') {
      if (me.id !== p.author || body.consent !== true || body.version !== v) return res.sendStatus(403)
      if (index !== undefined && (!Number.isInteger(index) || index < 0 || index >= p.steps.length))
        return res.sendStatus(400)
      const indexes = index === undefined ? p.steps.map((_, i) => i) : [index]
      if (!(await queue(config, p, indexes, index !== undefined))) return res.sendStatus(409)
    }
    if (action === 'image') {
      if (!Number.isInteger(index)) return res.sendStatus(400)
      const a = await Art.findOne({ ...filter, index })
      if (!a?.key) return res.sendStatus(404)
      const file = await s3.send(new GetObjectCommand({ Bucket: bucket, Key: a.key }))
      return res.json({ data: await file.Body.transformToString('base64') })
    }
    if (action === 'assets' || action === 'generate') {
      const assets = await Art.find(filter).select('-key -lease -bucket -metadata.prompt').lean()
      const provider = me.id === p.author ? await worker(config).catch(() => ({ enabled: false })) : null
      return res.json({
        assets: assets.map((a) => ({ ...a, available: !!a.metadata })),
        version: v,
        provider,
      })
    }
    let s = await Playback.findById(me.id)
    if (action === 'open' && (!s || s.post !== p.id || s.version !== v || s.expires < Date.now())) {
      s = await Playback.findByIdAndUpdate(
        me.id,
        {
          $set: {
            post: id,
            version: v,
            index: 0,
            paused: false,
            linked: false,
            replay: 0,
            expires: expiry(),
            requests: [],
          },
          $inc: { revision: 1 },
        },
        { upsert: true, returnDocument: 'after' },
      )
    }
    if (!s || s.post !== id || s.version !== v || s.expires < Date.now()) return res.sendStatus(409)
    if (action === 'link' && !config.production) return res.sendStatus(403)
    if (body.revision === s.revision) s = await advance(s, p, action, undefined, index)
    if (!s) return res.sendStatus(409)
    return res.json(state(s))
  })
}
