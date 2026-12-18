import { Router } from 'express'
import { checkMongo, checkWorker } from '../services/health.js'

export function healthRoutes(config) {
  const router = Router()
  const local = { service: 'backend', mode: config.mode, aws: config.mode === 'aws' ? 'configured' : 'disabled' }

  router.get('/health', (_request, response) => {
    response.set('Cache-Control', 'no-store').json({ ...local, status: 'ok' })
  })

  router.get('/api/health', async (_request, response) => {
    const [worker, mongodb] = await Promise.all([checkWorker(config), checkMongo(config)])
    const ready = worker === 'ok' && (mongodb === 'ok' || mongodb === 'disabled')

    response.status(ready ? 200 : 503).set('Cache-Control', 'no-store').json({
      ...local,
      status: ready ? 'ok' : 'degraded',
      checks: { worker, mongodb },
      ...(config.mode === 'aws' && { region: config.awsRegion, ...(config.recipeTable && { recipeSync: true }), ...(config.production && { accounts: true }), language: config.language,
        maxBytes: config.maxBytes, maxSeconds: config.maxSeconds }),
    })
  })

  return router
}
