import { useState, useEffect } from 'react'
import { useKitchen } from './state'
export default function Together({ post, step, set }) {
  const { api, say } = useKitchen()
  const [room, change] = useState(null)
  async function sync(action) {
    try {
      const next = await api('/cook', { id: post.id, step, action })
      if (next.live && !next.host) set(next.step)
      change(next.live ? next : null)
      if (!next.live && action === 'join') say('No active family session for this recipe.')
    } catch (e) {
      change(null)
      say(e.message)
    }
  }
  useEffect(() => {
    if (!room) return
    if (room.host) {
      sync('move')
      return
    }
    const timer = setInterval(() => sync('join'), 2500)
    return () => clearInterval(timer)
  }, [step, room?.host])
  return (
    <section>
      <h3>Cook together</h3>
      <p className="subtle">
        Family members open this recipe and join to follow the host’s steps for up to two hours.
      </p>
      <div className="row">
        {room ? (
          <button className="text-button" onClick={() => (room.host ? sync('stop') : change(null))}>
            {room.host ? 'End family session' : 'Stop following'}
          </button>
        ) : (
          <>
            <button className="text-button" onClick={() => sync('start')}>
              Host session
            </button>
            <button className="text-button" onClick={() => sync('join')}>
              Join session
            </button>
          </>
        )}
      </div>
    </section>
  )
}
