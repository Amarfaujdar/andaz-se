import mongoose from 'mongoose'

export async function checkWorker({ workerUrl, timeoutMs, mode }) {
  try {
    const response = await fetch(`${workerUrl}/health`, {
      signal: AbortSignal.timeout(timeoutMs),
      redirect: 'error',
    })
    if (!response.ok) return 'unavailable'
    const result = await response.json()
    // A 200 response from an unrelated process on the same port is not enough.
    return result.service === 'ai-worker' && result.status === 'ok' &&
      result.mode === mode && result.aws === (mode === 'aws' ? 'configured' : 'disabled') ? 'ok' : 'invalid'
  } catch (error) {
    if (error.name === 'TimeoutError') return 'timeout'
    return error instanceof SyntaxError ? 'invalid' : 'unavailable'
  }
}

export async function checkMongo({ mongoUri, timeoutMs }) {
  if (!mongoUri) return 'disabled'

  if (mongoose.connection.readyState === 1 && mongoose.connection.db) {
    try {
      await mongoose.connection.db.command({ ping: 1 }, { timeoutMS: timeoutMs })
      return 'ok'
    } catch {
      return 'unavailable'
    }
  }
  const connection = mongoose.createConnection()
  try {
    await connection.openUri(mongoUri, {
      serverSelectionTimeoutMS: timeoutMs,
      connectTimeoutMS: timeoutMs,
      socketTimeoutMS: timeoutMs,
      maxPoolSize: 1,
      autoCreate: false,
      autoIndex: false,
    })
    await connection.db.command({ ping: 1 }, { timeoutMS: timeoutMs })
    return 'ok'
  } catch {
    return 'unavailable'
  } finally {
    await connection.destroy()
  }
}
