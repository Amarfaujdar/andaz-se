import { checkSydney, JobError } from './uploads.js'

export async function checkAccess(config) {
  await checkSydney(config)
  const response = await fetch(`${config.workerUrl}/internal/access`, {
    headers: { Authorization: 'Bearer ' + config.workerToken },
    redirect: 'error', signal: AbortSignal.timeout(25000),
  })
  const body = await response.json()
  if (!response.ok) {
    if (body.detail === 'TRANSCRIBE_POLICY') throw new JobError('TRANSCRIBE_POLICY')
    throw new JobError(response.status === 403 ? 'AWS_ACCESS' : 'WORKER_UNAVAILABLE')
  }
  if (body.readProbe !== 'accepted' || body.bucket !== config.bucket || body.region !== config.awsRegion) {
    throw new JobError('WORKER_CONFIG')
  }
}

export function workerClient(config) {
  return async (action, job) => {
    const metadata = {
      id: job.id, family: config.family, language: job.language,
      bucket: config.bucket, region: config.awsRegion,
    }
    const endpoint = action === 'visual' ? '/internal/visual' : action === 'recipe' ? '/internal/recipe' :
      action === 'captions' ? '/internal/captions/poll' : `/internal/transcribe/${action}`
    const response = await fetch(`${config.workerUrl}${endpoint}`, {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(action === 'visual' ? 145000 : action === 'recipe' ? 70000 : 45000),
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + config.workerToken },
      body: JSON.stringify(action === 'recipe' ? job.transcript :
        action === 'visual' ? { job: metadata, transcript: job.transcript } : metadata),
    })
    const result = await response.json()
    if (!response.ok) {
      const known = ['INVALID_VISUAL', 'INVALID_RECIPE', 'BEDROCK_UNAVAILABLE', 'BEDROCK_AccessDeniedException',
        'BEDROCK_ValidationException', 'BEDROCK_ThrottlingException', 'BEDROCK_ResourceNotFoundException',
        'BEDROCK_ModelNotReadyException', 'AWS_ACCESS', 'AWS_REJECTED', 'INVALID_TRANSCRIPT', 'INVALID_MEDIA', 'MISSING_OBJECT',
        'WORKER_CONFIG', 'WORKER_AUTH', 'TRANSCRIBE_DELETE_DENIED']
      throw new JobError(known.includes(result.detail) ? result.detail : 'WORKER_UNAVAILABLE',
        response.status >= 500)
    }
    if (action === 'visual') {
      if (!Array.isArray(result.events)) throw new JobError('INVALID_VISUAL')
      return result.events
    }
    if (action === 'recipe') {
      if (!result.title || !Array.isArray(result.ingredients) || !Array.isArray(result.steps)) {
        throw new JobError('INVALID_RECIPE')
      }
      return result
    }
    if (action === 'captions') {
      if (!['IN_PROGRESS', 'COMPLETED', 'FAILED'].includes(result.status)) {
        throw new JobError('WORKER_UNAVAILABLE', true)
      }
      if (result.status === 'COMPLETED' &&
          (!Array.isArray(result.recipe?.ingredients) || !Array.isArray(result.recipe?.steps))) {
        throw new JobError('INVALID_TRANSCRIPT')
      }
      return result
    }
    if (action === 'delete' ? result.status !== 'DELETED' :
        !['IN_PROGRESS', 'QUEUED', 'COMPLETED', 'FAILED'].includes(result.status)) {
      throw new JobError('WORKER_UNAVAILABLE', true)
    }
    if (result.status === 'COMPLETED' && !Array.isArray(result.transcript?.words)) {
      throw new JobError('INVALID_TRANSCRIPT')
    }
    return result
  }
}
