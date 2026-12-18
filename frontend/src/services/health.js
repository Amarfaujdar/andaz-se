import axios from 'axios'

export async function getHealth(signal) {
  const { data } = await axios.get('/health', {
    baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
    timeout: 12000,
    signal,
    // A degraded API still has useful, verified information about each dependency.
    validateStatus: status => status === 200 || status === 503,
  })
  const validMode = (data?.mode === 'local' && data.aws === 'disabled') ||
    (data?.mode === 'aws' && data.aws === 'configured' && data.region === 'ap-southeast-2')
  if (data?.service !== 'backend' || !validMode || !data.checks?.worker) {
    throw new Error('Unexpected API response')
  }
  return data
}
