import express from 'express'
import helmet from 'helmet'
import { healthRoutes } from './routes/health.js'
import { jobRoutes } from './routes/jobs.js'
import { checkAccess } from './services/worker.js'

export function createApp(config, jobs, verifyAccess = () => checkAccess(config)) {
  const app = express()
  app.use(helmet())
  app.use(healthRoutes(config))
  if (config.mode === 'aws') app.use('/api/jobs', jobRoutes(config, jobs, verifyAccess))

  app.use((_request, response) => {
    response.status(404).json({ error: 'Route not found' })
  })

  app.use((_error, _request, response, _next) => {
    // Never send dependency error messages or connection strings to the browser.
    response.status(500).json({ error: 'Internal server error' })
  })

  return app
}
