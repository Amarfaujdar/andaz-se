import { Link, useNavigate } from 'react-router-dom'
import { Scene } from '../scenes/Scene'
import { Head } from './ui'
import { useKitchen } from './state'
import { useState } from 'react'
import { Original } from './Media'
export function WorldPage() {
  const { posts } = useKitchen()
  const navigate = useNavigate()
  const routes = [
    ['Recipe book', '/book'],
    ['Stove', '/cook/' + posts[0].id],
    ['Family portraits', '/family'],
    ['Radio', '/recordings'],
    ['Spices', '/search'],
    ['Scale', '/studio?tool=scale'],
    ['Window', '/explore'],
    ['Camera', '/studio'],
  ]
  const [hover, set] = useState(null)
  return (
    <section className="page">
      <Head title="Inside the kitchen" tag="Drag to rotate · Select an object" />
      <div className="room">
        <Scene type="room" focus={hover} hover={set} pick={(i) => navigate(routes[i][1])} />
        <div className="room-caption">
          {routes[hover]?.[0] || 'Pick an object or use the shortcuts below'}
        </div>
      </div>
      <div className="tabs">
        {routes.map(([name, to], i) => (
          <Link
            key={name}
            className="secondary"
            to={to}
            onFocus={() => set(i)}
            onMouseEnter={() => set(i)}
            onMouseLeave={() => set(null)}
          >
            {name}
          </Link>
        ))}
      </div>
    </section>
  )
}
export function Recordings() {
  const clips = useKitchen().posts.filter((p) => p.media)
  const [id, set] = useState('')
  const p = clips.find((p) => p.id === id) || clips[0]
  return (
    <section className="page">
      <Head title="Voices of home" tag="Original recordings" />
      <div className="split">
        <div className="visual">
          {p ? (
            <Original post={p} />
          ) : (
            <p>
              No recordings have been shared with this kitchen. Open a completed video in Studio to
              listen privately.
            </p>
          )}
        </div>
        <div className="stack">
          {clips.map((c) => (
            <button key={c.id} className="text-button" onClick={() => set(c.id)}>
              {c.title}
            </button>
          ))}
          <Link className="primary" to="/studio">
            Open Studio
          </Link>
        </div>
      </div>
    </section>
  )
}
