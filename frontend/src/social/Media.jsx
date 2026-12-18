import { useEffect, useRef, useState } from 'react'
import { motion } from 'motion/react'
import { useKitchen } from './state'
import Compare from './Compare'
import { Camera, CameraOff } from 'lucide-react'
import { shortTime, picture } from './data'

export function Original({ post, time, playing = false, active = true, reference }) {
  const { api, production } = useKitchen()
  const internal = useRef()
  const ref = reference || internal
  const canvas = useRef()
  const [error, fail] = useState('')
  const [src, set] = useState('')
  const [now, seek] = useState(0)
  const [peaks, wave] = useState([])
  useEffect(() => {
    if (!post.media || !active) return
    const c = new AbortController()
    let url
    fail('')
    set('')
    wave([])
    if (production) {
      set('/api/community/video/' + post.id)
      return () => c.abort()
    }
    api('/video/' + post.id, null, c.signal)
      .then(async (blob) => {
        if (c.signal.aborted) return
        url = URL.createObjectURL(blob)
        set(url)
        if (blob.size > 40e6 || !window.OfflineAudioContext) return
        try {
          const ctx = new OfflineAudioContext(1, 1, 8000)
          const audio = await ctx.decodeAudioData(await blob.arrayBuffer())
          const samples = audio.getChannelData(0)
          const stride = Math.ceil(samples.length / 110)
          const data = Array.from({ length: 110 }, (_, i) => {
            let max = 0
            for (let j = i * stride; j < Math.min(samples.length, (i + 1) * stride); j += 5)
              max = Math.max(max, Math.abs(samples[j]))
            return max
          })
          if (!c.signal.aborted) wave(data)
        } catch {
          /* The native player still exposes the audio and timeline. */
        }
      })
      .catch(() => {
        if (!c.signal.aborted) fail('Video unavailable. Check access or reopen the original clip.')
      })
    return () => {
      c.abort()
      if (url) URL.revokeObjectURL(url)
    }
  }, [post.id, post.media, api, active, production])
  useEffect(() => {
    if (time != null && ref.current && src) {
      ref.current.currentTime = time
      ref.current.play().catch(() => {})
    }
  }, [time, src])
  if (!post.media || !active)
    return (
      <motion.img
        layoutId={'picture' + post.id}
        className="still"
        src={picture(post)}
        alt={post.sample ? post.title : 'Illustrative cover'}
      />
    )
  if (error || !src)
    return (
      <p className="loading" role="status">
        {error || 'Loading private video…'}
      </p>
    )
  return (
    <div className="source">
      <video
        src={src}
        ref={ref}
        controls
        playsInline
        muted={playing}
        autoPlay={playing}
        loop={playing}
        onError={() => fail('This browser cannot play the clip.')}
        onTimeUpdate={(e) => seek(e.currentTarget.currentTime)}
      />
      {!playing && peaks.length > 0 && (
        <button
          className="wave"
          ref={canvas}
          aria-label="Seek original audio"
          onClick={(e) => {
            const box = e.currentTarget.getBoundingClientRect()
            ref.current.currentTime =
              ref.current.duration * (e.detail ? (e.clientX - box.left) / box.width : 0)
          }}
        >
          {peaks.map((n, i) => (
            <i
              key={i}
              style={{
                height: Math.max(2, n * 46),
                background:
                  i / 110 <= now / ref.current?.duration ? 'var(--terra)' : 'var(--color-muted)',
              }}
            />
          ))}
        </button>
      )}
      {!playing && <small>{shortTime(now)} · Original recording</small>}
    </div>
  )
}
export function LiveCamera({ reference, post }) {
  const video = useRef(),
    stream = useRef(),
    mounted = useRef()
  const [active, set] = useState(false)
  const [error, fail] = useState('')
  function stop() {
    stream.current?.getTracks().forEach((t) => t.stop())
    stream.current = null
  }
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      stop()
    }
  }, [])
  async function toggle() {
    if (active) {
      stop()
      set(false)
      return
    }
    try {
      fail('')
      const feed = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      })
      if (!mounted.current || stream.current) {
        feed.getTracks().forEach((t) => t.stop())
        return
      }
      stream.current = feed
      video.current.srcObject = feed
      set(true)
    } catch {
      fail('Camera unavailable. Allow camera access on this device to compare.')
    }
  }
  return (
    <div className="stack">
      <video hidden={!active} ref={video} muted autoPlay playsInline />
      <button className="secondary" onClick={toggle}>
        {active ? <CameraOff /> : <Camera />}
        {active ? 'Stop camera' : 'Compare with my camera'}
      </button>
      <p className="subtle">
        {error || 'Your camera stays on this device unless you choose to send a comparison.'}
      </p>
      {active && post.media && post.job && <Compare camera={video} reference={reference} post={post} />}
    </div>
  )
}
