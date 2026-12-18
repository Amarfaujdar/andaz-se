import { useEffect, useState } from 'react'
import { getHealth } from '../services/health'

export default function useHealth() {
  const [result, setResult] = useState(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const request = new AbortController()
    getHealth(request.signal)
      .then(data => {
        if (!request.signal.aborted) setResult(data)
      })
      .catch(() => {
        if (!request.signal.aborted) setResult({ status: 'offline' })
      })
    return () => request.abort()
  }, [attempt])

  function refresh() {
    setResult(null)
    setAttempt(previous => previous + 1)
  }

  return { result, refresh }
}
