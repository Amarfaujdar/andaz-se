import {runArt} from './services/stories.js'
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
  const createJobs = scoped => jobService(scoped, uploadService(scoped), workerClient(scoped))
  if (config.production) {
    const families = new Map()
    config.forFamily = family => {
      if (!families.has(family)) {
        if (families.size >= 128) families.delete(families.keys().next().value)
        families.set(family, createJobs({ ...config, family }))
      }
      return families.get(family)
    }
  }
  jobs = createJobs(config)
}
const stopArt=config.mode==='aws'?runArt(config):null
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
    stopArt?.()
    stopRunner?.()
    server.close(() => mongoose.disconnect())
  })
}
