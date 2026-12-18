import { useState } from 'react'
import { useKitchen } from './state'
function capture(video) {
  if (!video?.videoWidth) throw Error('Wait for both videos to load.')
  const canvas = document.createElement('canvas')
  const ratio = 384 / Math.max(video.videoWidth, video.videoHeight)
  canvas.width = video.videoWidth * ratio
  canvas.height = video.videoHeight * ratio
  canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height)
  return canvas.toDataURL('image/jpeg', 0.72).split(',')[1]
}
export default function Compare({ camera, reference, post }) {
  const { api } = useKitchen()
  const [pair, set] = useState(null)
  const [feedback, show] = useState(null)
  const [error, fail] = useState('')
  const [busy, wait] = useState(false)
  function preview() {
    fail('')
    show(null)
    try {
      set({ reference: capture(reference.current), current: capture(camera.current) })
    } catch (e) {
      fail(e.message)
    }
  }
  async function send() {
    wait(true)
    try {
      show(await api('/compare', { id: post.id, ...pair, consent: true }))
      set(null)
    } catch {
      fail('Comparison failed. Check Nova Lite access and try again.')
    } finally {
      wait(false)
    }
  }
  return (
    <div className="stack">
      {!pair ? (
        <button className="text-button" onClick={preview}>
          Preview two frames for comparison
        </button>
      ) : (
        <>
          <div className="row">
            {Object.entries(pair).map(([key, data]) => (
              <img key={key} style={{ width: '46%' }} alt={key} src={'data:image/jpeg;base64,' + data} />
            ))}
          </div>
          <p>
            Send just these two frames to Nova Lite in Sydney? Only share images with permission. AWS
            charges may apply.
          </p>
          <button disabled={busy} onClick={send} className="primary">
            {busy ? 'Comparing…' : 'Send frames & compare'}
          </button>
          <button disabled={busy} onClick={() => set(null)}>
            Discard frames
          </button>
        </>
      )}
      {error && <p role="alert">{error}</p>}
      {feedback && (
        <div role="status">
          <h3>Visual observations</h3>
          {feedback.differences.map((d, i) => (
            <p key={i}>{d}</p>
          ))}
          <p>{feedback.uncertainty}</p>
          <small>Do not use visual feedback to determine food safety or doneness.</small>
        </div>
      )}
    </div>
  )
}
