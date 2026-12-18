import { timingSafeEqual } from 'node:crypto'
import express from 'express'
import { publicJob, errorCode } from '../services/jobs.js'
import { validUpload, JobError } from '../services/uploads.js'

export function jobRoutes(config, jobs, checkAccess) {
  const router = express.Router()
  const expected = Buffer.from('Bearer ' + config.accessToken)

  router.use((req, res, next) => {
    res.set('Cache-Control', 'no-store')
    const supplied = Buffer.from(req.get('authorization') ?? '')
    if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) {
      return res.status(401).json({ error: 'UNAUTHORIZED' })
    }
    next()
  })
  router.use(express.json({ limit: '4kb' }))
  router.get('/', async (_req, res) => {
    res.json({ jobs: (await jobs.recent()).map(job => publicJob(job)) })
  })
  router.post('/uploads', async (req, res) => {
    if (!validUpload(req.body ?? {}, config.maxBytes)) {
      return res.status(400).json({ error: 'INVALID_UPLOAD' })
    }
    // Fail before issuing an S3 form if the project cannot access Transcribe.
    const result = await jobs.reserve(req.body, checkAccess)
    res.status(result.upload ? 201 : 200).json(result)
  })
  router.param('id', async (req, res, next, id) => {
    if (/^[0-9a-f]{32}$/.test(id)) req.job = await jobs.find(id)
    if (!req.job) return res.status(404).json({ error: 'JOB_NOT_FOUND' })
    next()
  })
  router.get('/:id', (req, res) => res.json(publicJob(req.job, true)))
  router.post('/:id/confirm', async (req, res) => res.status(202).json(await jobs.confirm(req.job)))
  router.post('/:id/retry', async (req, res) => res.status(202).json(await jobs.retry(req.job)))
  router.post('/:id/captions', async (req, res) => res.status(202).json(await jobs.extractCaptions(req.job)))
  router.delete('/:id', async (req, res) => {
    await jobs.remove(req.job)
    res.sendStatus(204)
  })
  router.use((error, _req, res, _next) => {
    if (error.type === 'entity.parse.failed' || error.type === 'entity.too.large') {
      return res.status(400).json({ error: 'INVALID_UPLOAD' })
    }
    const code = errorCode(error)
    const forbidden = ['AWS_ACCESS', 'TRANSCRIBE_POLICY', 'TRANSCRIBE_DELETE_DENIED'].includes(code)
    res.status(forbidden ? 403 : error instanceof JobError ? 409 : 503).json({ error: code })
  })
  return router
}
