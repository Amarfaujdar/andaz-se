function integer(value, name, min, max) {
  const number = Number(value)
  if (!Number.isInteger(number) || number < min || number > max) {
    throw new Error(`${name} must be an integer between ${min} and ${max}`)
  }
  return number
}

export function readConfig(env = process.env) {
  const mode = env.APP_MODE ?? 'local'
  if (!['local', 'aws'].includes(mode)) throw new Error('Unknown APP_MODE')

  const worker = URL.parse(env.WORKER_URL ?? 'http://127.0.0.1:8000')
  if (!worker || !['http:', 'https:'].includes(worker.protocol) || worker.username || worker.password ||
      worker.pathname !== '/' || worker.search || worker.hash) {
    throw new Error('WORKER_URL must be an HTTP(S) origin without credentials')
  }

  const config = {
    host: env.HOST ?? '127.0.0.1',
    port: integer(env.PORT ?? 5000, 'PORT', 1, 65535),
    mode,
    workerUrl: worker.origin,
    timeoutMs: integer(env.HEALTH_TIMEOUT_MS ?? 2000, 'HEALTH_TIMEOUT_MS', 100, 10000),
    mongoUri: env.MONGODB_URI?.trim() || null,
    awsRegion: env.AWS_REGION || env.AWS_DEFAULT_REGION || 'ap-southeast-2',
    language: env.TRANSCRIBE_LANGUAGE || 'hi-IN',
  }
  if (mode === 'local') return config
  if (config.awsRegion !== 'ap-southeast-2' || (env.AWS_DEFAULT_REGION && env.AWS_DEFAULT_REGION !== config.awsRegion)) {
    throw new Error('Set AWS_REGION and AWS_DEFAULT_REGION to ap-southeast-2')
  }
  if (!['hi-IN', 'en-IN'].includes(config.language)) throw new Error('Unsupported TRANSCRIBE_LANGUAGE')
  if (env.BEDROCK_MODEL_ID && env.BEDROCK_MODEL_ID !== 'amazon.nova-lite-v1:0') {
    throw new Error('Only direct Sydney Nova Lite is configured')
  }

  if (config.host !== '127.0.0.1' || worker.hostname !== '127.0.0.1') {
    throw new Error('AWS development mode requires loopback')
  }
  if (!env.DEV_ACCESS_TOKEN || env.DEV_ACCESS_TOKEN.length < 32 ||
      !env.WORKER_TOKEN || env.WORKER_TOKEN.length < 32 || env.DEV_ACCESS_TOKEN === env.WORKER_TOKEN) {
    throw new Error('Start the protected development services with npm run dev:aws')
  }
  const family = env.FAMILY_ID ?? 'home'
  if (!/^[a-z0-9-]{1,48}$/.test(family)) throw new Error('Invalid FAMILY_ID')
  if (!/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(env.S3_BUCKET_NAME ?? '')) {
    throw new Error('Set S3_BUCKET_NAME to the private project bucket')
  }
  return {
    ...config, family, bucket: env.S3_BUCKET_NAME,
    profile: env.AWS_PROFILE || 'andaaz',
    accessToken: env.DEV_ACCESS_TOKEN, workerToken: env.WORKER_TOKEN,
    mongoUri: config.mongoUri || 'mongodb://127.0.0.1:27017/andaaz_se',
    maxBytes: integer(env.MAX_VIDEO_MB ?? 100, 'MAX_VIDEO_MB', 1, 250) * 1024 * 1024,
    maxSeconds: integer(env.MAX_VIDEO_SECONDS ?? 300, 'MAX_VIDEO_SECONDS', 1, 1800),
    pollMs: integer(env.POLL_SECONDS ?? 8, 'POLL_SECONDS', 3, 60) * 1000,
    postSeconds: integer(env.UPLOAD_EXPIRY_SECONDS ?? 300, 'UPLOAD_EXPIRY_SECONDS', 30, 900),
  }
}
