import { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import useHealth from '../hooks/useHealth'
import { samples, creators } from './data'

const Community = createContext(null)
export const useKitchen = () => useContext(Community)
const empty = { people: [], posts: [], messages: [], relatives: [], saved: [], following: [] }
function read(key) {
  try {
    return JSON.parse(localStorage.getItem(key)) || {}
  } catch {
    return {}
  }
}
export function KitchenProvider({ children }) {
  const health = useHealth()
  const navigate = useNavigate()
  const [token, setToken] = useState('')
  const [data, setData] = useState(empty)
  const [notice, say] = useState('')
  const [dark, setDark] = useState(() => !!read('andaaz.theme').dark)
  const [local, setLocal] = useState(() => {
    const current = read('andaaz.preview')
    const old = read('andaaz.samples')
    if (Array.isArray(old) && !current.save) {
      const ids = { halwa: 'sample-3', dal: 'sample-0', paratha: 'sample-4' }
      current.save = old.map((k) => ids[k]).filter(Boolean)
    }
    return current
  })
  const [pending, setPending] = useState(false)
  const active = useRef(false)
  const production = health.result?.accounts
  const signed = Boolean(data.me)
  const identity = useRef(token)
  identity.current = token
  const auth = token && !production ? { Authorization: 'Bearer ' + token } : {}
  const api = useCallback(
    async (path = '', body, signal) => {
      const res = await fetch('/api/community' + path, {
        method: body ? 'POST' : 'GET',
        headers: { ...auth, ...(body && { 'Content-Type': 'application/json' }) },
        body: body ? JSON.stringify(body) : undefined,
        signal,
      })
      if (res.status === 401) {
        setData(empty)
        setToken('')
      }
      if (!res.ok)
        throw Error(
          res.status === 401
            ? 'Sign in to your family kitchen first.'
            : res.status === 403
              ? 'Permission denied. Check the sharing and privacy settings.'
              : 'Could not complete this action. Check your connection and try again.',
        )
      return res.status === 204 ? null : path.startsWith('/video/') ? res.blob() : res.json()
    },
    [token, production],
  )
  useEffect(() => {
    const ctl = new AbortController()
    if (production || token)
      api('', null, ctl.signal)
        .then(setData)
        .catch(() => {
          if (!ctl.signal.aborted) setData(empty)
        })
    else setData(empty)
    return () => ctl.abort()
  }, [api])
  useEffect(() => {
    if (!signed) return
    const ctl = new AbortController()
    async function refresh() {
      if (document.hidden || active.current) return
      try {
        const fresh = await api('', null, ctl.signal)
        if (!active.current && !ctl.signal.aborted) setData(fresh)
      } catch {
        /* Keep the latest successful feed while offline. */
      }
    }
    const timer = setInterval(refresh, 30000)
    window.addEventListener('recipe-ready', refresh)
    window.addEventListener('focus', refresh)
    return () => {
      ctl.abort()
      clearInterval(timer)
      window.removeEventListener('recipe-ready', refresh)
      window.removeEventListener('focus', refresh)
    }
  }, [signed, api])
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
    try {
      localStorage.setItem('andaaz.theme', JSON.stringify({ dark }))
    } catch {}
  }, [dark])
  useEffect(() => {
    const t = setTimeout(() => say(''), 3800)
    return () => clearTimeout(t)
  }, [notice])
  function remember(patch) {
    const next = { ...local, ...patch }
    setLocal(next)
    try {
      localStorage.setItem('andaaz.preview', JSON.stringify(next))
    } catch {
      say('Changes will last for this visit only.')
    }
  }
  async function send(path, body, done) {
    if (active.current) return
    active.current = true
    setPending(true)
    try {
      const result = await api(path, body)
      const fresh = await api()
      if (identity.current !== token) return
      setData(fresh)
      done?.(result)
    } catch (e) {
      say(e.message)
    } finally {
      active.current = false
      setPending(false)
    }
  }
  const people = [...data.people, ...creators]
  const person = (id) => people.find((p) => p.id === id) || { id, name: 'Home cook' }
  const saved = [...data.saved, ...(local.save || [])]
  const following = [...data.following, ...(local.follow || [])]
  const posts = [
    ...data.posts,
    ...samples.map((p) => ({
      ...p,
      liked: local.like?.includes(p.id),
      count: local.like?.includes(p.id) ? 1 : 0,
      comments: local[p.id] || [],
    })),
  ]
  function action(action, id, on, text, done) {
    if (id.startsWith('sample-') || id.startsWith('cook-')) {
      const prev = local[action] || []
      if (action === 'comment') remember({ [id]: [...(local[id] || []), { author: 'preview', text }] })
      else remember({ [action]: on ? [...new Set([...prev, id])] : prev.filter((v) => v !== id) })
      say('Sample activity saved on this device.')
      done?.()
    } else send('/action', { action, id, on, text }, done)
  }
  function logout() {
    setToken('')
    setData(empty)
    navigate('/')
  }
  return (
    <Community.Provider
      value={{
        health,
        production,
        token,
        setToken,
        logout,
        signed,
        ...data,
        posts,
        person,
        people,
        following,
        saved,
        action,
        api,
        send,
        pending,
        dark,
        setDark,
        notice,
        say,
        local,
        remember,
      }}
    >
      {children}
      {notice && (
        <div className="toast" role="status">
          {notice}
        </div>
      )}
    </Community.Provider>
  )
}
