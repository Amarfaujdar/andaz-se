import Job from '../models/ProcessingJob.js'

export async function voiceRecipe(config, id) {
  if (id !== undefined && (typeof id !== 'string' || !/^[a-f0-9]{32}$/.test(id))) return null
  const job = await Job.findOne({ family: config.family, bucket: config.bucket, status: 'COMPLETED',
    'recipe.steps.0': { $exists: true }, ...(id && { _id: id }) }).sort({ updatedAt: -1 }).select('recipe')
  if (!job) return null
  const { title, steps, ingredients } = job.recipe
  return { id: job.id, title, steps: steps.map(s => s.text), ingredients: (ingredients || []).map(i => i.text) }
}

export async function recordReading(config, id, body, device) {
  const { offset, grams, celsius, capturedAt } = body || {}
  const valid = (v, min, max) => Number.isFinite(v) && v >= min && v <= max
  if (typeof id !== 'string' || !/^[a-f0-9]{32}$/.test(id) || !valid(offset, 0, 1800) ||
      !Number.isSafeInteger(capturedAt) || !valid(capturedAt, 1, Date.now() + 60000) ||
      (grams === undefined && celsius === undefined) ||
      (grams !== undefined && !valid(grams, 0, 100000)) ||
      (celsius !== undefined && !valid(celsius, -50, 500))) return false
  const reading = { offset, grams, celsius, capturedAt, device, simulated: device === 'simulator' }
  // Embed readings so family isolation and deletion follow the original clip.
  const result = await Job.updateOne({ _id: id, family: config.family, bucket: config.bucket,
    status: 'COMPLETED', duration: { $gte: offset }, readings: {
      $not: { $elemMatch: { device, capturedAt } },
    } }, { $push: { readings: { $each: [reading], $sort: { offset: 1 }, $slice: -600 } } })
  return result.modifiedCount === 1
}
