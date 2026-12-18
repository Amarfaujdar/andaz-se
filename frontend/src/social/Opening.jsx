import { useState, useEffect, useRef } from 'react'
import { dishes } from './DishArt'
import { Link } from 'react-router-dom'
import { useKitchen } from './state'
import { useLocation } from 'react-router-dom'
import Sprite from './Sprite'

export default function Opening() {
  const { pathname } = useLocation()
  const { posts } = useKitchen()
  const dialog = useRef()
  const [open, set] = useState(() => {
    try {
      return pathname === '/' && !localStorage.getItem('andaaz.film')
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
    return () => el.close()
  }, [open])
  if (!open) return null
  return (
    <dialog ref={dialog} className="dadi-welcome" aria-label="Andaaz Se opening" onCancel={() => set(false)}>
      <Sprite name="hello" className="welcome-dadi"/>
      <h1>Namaste, welcome to Dadi’s rasoi</h1>
      <p>What shall we cook today?</p>
      <div className="step-tags">
        {dishes.slice(0,4).map(([label,key,pattern]) => {
          const post = posts.find(p => p.steps.length && pattern.test(p.title))
          return post && <Link className="cue" key={key} onClick={()=>set(false)} to={'/recipe/'+post.id}>
            <Sprite name={'dishes/'+key}/>{label}
          </Link>
        })}
      </div>
      <button className="primary" onClick={()=>set(false)}>Explore Home</button>
    </dialog>
  )
}
