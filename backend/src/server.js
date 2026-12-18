import { createApp } from './app.js'
import { readConfig } from './config/env.js'
import mongoose from 'mongoose'
import Job from './models/ProcessingJob.js'
import { jobService } from './services/jobs.js'
import { uploadService } from './services/uploads.js'
import { workerClient } from './services/worker.js'

const config = readConfig()
let jobs
let stopRunner
if (config.mode === 'aws') {
  try {
    await mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 5000 })
    await Job.init()
  } catch {
    console.error('Cannot initialise jobs. Verify MongoDB and MONGODB_URI.')
    process.exit(1)
  }
  jobs = jobService(config, uploadService(config), workerClient(config))
}
const app = createApp(config, jobs)
const server = app.listen(config.port, config.host, (error) => {
  if (error) {
    console.error(`Cannot start API on port ${config.port} (${error.code})`)
    mongoose.disconnect()
    process.exitCode = 1
    return
  }
  stopRunner = jobs?.run()
  console.log(`Andaaz Se API · ${config.mode} · http://${config.host}:${config.port}`)
})

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => {
    stopRunner?.()
    server.close(() => mongoose.disconnect())
  })
}
