import { useState, useEffect, useRef } from 'react'
import { useReducedMotion } from 'motion/react'
import { useLocation } from 'react-router-dom'
import Sprite from './Sprite'

export default function Opening() {
  const { pathname } = useLocation()
  const reduce = useReducedMotion()
  const dialog = useRef()
  const [open, set] = useState(() => {
    try {
      return (
        pathname === '/' &&
        !localStorage.getItem('andaaz.film') &&
        !window.matchMedia('(prefers-reduced-motion: reduce)').matches
      )
    } catch {
      return false
    }
  })
  useEffect(() => {
    const replay = () => set(true)
    window.addEventListener('play-opening', replay)
    return () => window.removeEventListener('play-opening', replay)
  }, [])
  useEffect(() => {
    if (!open) return
    try {
      localStorage.setItem('andaaz.film', 'seen')
    } catch {}
    const el = dialog.current
    el.showModal()
    const t = setTimeout(() => set(false), reduce ? 2500 : 2600)
    return () => {
      clearTimeout(t)
      el.close()
    }
  }, [open, reduce])
  if (!open) return null
  return (
    <dialog ref={dialog} className="opening" aria-label="Andaaz Se opening" onCancel={() => set(false)}>
      <Sprite name="hello" className="welcome-dadi"/>
      <div className="opening-copy">
        <div>
          Andaaz <i>Se</i>
        </div>
        <h1>
          Dadi ke haath ka andaaz,<br/> <em>Alexa ke saath.</em>
        </h1>
        <p>Preserve the taste. Relive the memories. Pass on the tradition.</p>
      </div>
      <button onClick={() => set(false)}>Skip intro →</button>
    </dialog>
  )
}
