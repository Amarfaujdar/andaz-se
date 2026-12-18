import { useEffect, useRef, useState, useCallback } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { ArrowLeft, ChevronLeft, ChevronRight, Pause, Play, RotateCcw } from 'lucide-react'
import { useKitchen } from './state'
import { Save } from './ui'
import Dialog from '../components/Dialog'
import { technique } from './techniques'
import { dishFor } from './DishArt'
import Sprite from './Sprite'
import KitchenTimer from '../components/KitchenTimer'
import './visual.css'

export default function Visual({ post }) {
  const { api, me, person, production, send } = useKitchen()
  const reduced = useReducedMotion()
  const id = post.id,
    count = post.steps.length,
    local = !!post.sample
  const [session, set] = useState(() => {
    let index = 0
    if (local)
      try {
        index = parseInt(localStorage.getItem('chapter:' + id), 10) || 0
      } catch {}
    return { index: Math.max(0, Math.min(count - 1, index)), revision: -1, paused: false, replay: 0 }
  })
  const [book, update] = useState({ assets: [] }),
    [image, show] = useState({}),
    [problem, fail] = useState(''),
    [voice, talk] = useState(false),
    [busy, wait] = useState(false)
  const { index, paused, linked, replay } = session
  const assets = book.assets
  const active = assets.find((a) => a.index === index)
  const meta = active?.metadata
  const pending = assets.some((a) => ['queued', 'working'].includes(a.status))
  const apiCall = useCallback(
    (action, data = {}) => api('/chapters', { id, action, ...data }),
    [id, api],
  )
  const accept = useCallback((next) => set((old) => (old.revision < next.revision ? next : old)), [])
  useEffect(() => {
    if (local) return
    let stopped = false,
      timer,
      opened = false
    async function poll() {
      try {
        const s = await apiCall(opened ? 'sync' : 'open')
        if (stopped) return
        opened = true
        accept(s)
        fail('')
      } catch {
        if (!stopped) fail('Sync unavailable. Reconnecting… Reload if you opened another story.')
      }
      if (!stopped) timer = setTimeout(poll, 2000)
    }
    poll()
    return () => {
      stopped = true
      clearTimeout(timer)
    }
  }, [local, apiCall, accept])
  useEffect(() => {
    if (local) return
    let stopped = false,
      timer
    async function refresh() {
      try {
        const result = await apiCall('assets')
        if (!stopped) update(result)
      } catch {
        if (!stopped) fail('Could not load chapter status.')
      }
      if (!stopped && pending) timer = setTimeout(refresh, 5000)
    }
    refresh()
    return () => {
      stopped = true
      clearTimeout(timer)
    }
  }, [local, apiCall, pending])
  const cache = useRef(new Map())
  const key = active?.available ? active.updatedAt + ':' + index : null
  useEffect(() => {
    if (!key) return
    let cancelled = false
    if (cache.current.has(key)) {
      show({ key, url: cache.current.get(key) })
      return
    }
    apiCall('image', { index })
      .then(({ data }) => {
        if (cancelled) return
        const url = 'data:image/webp;base64,' + data
        if (cache.current.size >= 6) cache.current.delete(cache.current.keys().next().value)
        cache.current.set(key, url)
        show({ key, url })
      })
      .catch(() => {
        if (!cancelled) show({ key, error: true })
      })
    return () => {
      cancelled = true
    }
  }, [apiCall, key, index])
  const move = useCallback(
    async (action, target) => {
      if (local) {
        const next =
          action === 'jump'
            ? target
            : action === 'next'
              ? Math.min(count - 1, index + 1)
              : action === 'previous'
                ? Math.max(0, index - 1)
                : index
        if (paused && ['next', 'previous', 'jump'].includes(action)) return
        set({
          ...session,
          index: next,
          paused: action === 'pause' || (paused && action !== 'resume'),
          replay: replay + Number(action === 'repeat'),
        })
        try {
          localStorage.setItem('chapter:' + id, String(next))
        } catch {}
      } else {
        try {
          accept(await apiCall(action, { revision: session.revision, index: target }))
        } catch {
          fail('Could not sync this action.')
        }
      }
    },
    [session, local, count, index, paused, replay, id, apiCall, accept],
  )
  useEffect(() => {
    const handler = (e) => {
      if (document.querySelector('dialog[open]') || e.target.closest('input,button,select,a,textarea'))
        return
      if (e.key === 'ArrowRight') move('next')
      if (e.key === 'ArrowLeft') move('previous')
      if (e.code === 'Space') {
        e.preventDefault()
        move(paused ? 'resume' : 'pause')
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [move, paused])
  const line = post.steps[index]
  useEffect(() => {
    if (!voice || paused || linked || !window.speechSynthesis) return
    const speech = new SpeechSynthesisUtterance(line)
    speech.lang = /[\u0900-\u097f]/.test(line) ? 'hi-IN' : 'en-IN'
    speechSynthesis.speak(speech)
    return () => speechSynthesis.cancel()
  }, [voice, paused, linked, line, index, replay])
  async function generate(single) {
    if (
      !confirm(
        'Allow Nova Lite to process the recipe and OpenAI to receive scene descriptions and a Dadi sprite? Up to ' +
          (single ? 1 : count) +
          ' paid chapter requests to each provider.',
      )
    )
      return
    wait(true)
    try {
      update(
        await apiCall('generate', {
          version: book.version,
          consent: true,
          index: single ? index : undefined,
        }),
      )
    } catch {
      alert('Generation could not be queued. Check provider settings and limits.')
    } finally {
      wait(false)
    }
  }
  const [sheet, openSheet] = useState(() => (window.location.hash === '#echo' ? { echo: true } : null))
  const touch = useRef()
  const { pose, cues, assets: props } = technique(line)
  const dish = dishFor(post)
  const url = key && image.key === key && image.url
  const ready = assets.filter((a) => a.status === 'ready').length
  const author = post.author === me
  return (
    <div className="folio">
      <header>
        <Link to={'/recipe/' + id}>
          <ArrowLeft size={18} /> Recipe
        </Link>
        <Save post={post} />
        <button disabled={linked || !window.speechSynthesis} onClick={() => talk(!voice)}>
          Browser voice · {voice && !linked ? 'On' : 'Off'}
        </button>
      </header>
      <main
        onTouchStart={(e) => {
          touch.current = e.touches[0]
        }}
        onTouchEnd={(e) => {
          const a = touch.current,
            b = e.changedTouches[0]
          if (!a || paused || e.target.closest('dialog,button,input')) return
          if (Math.abs(b.clientX - a.clientX) > 65 && Math.abs(b.clientY - a.clientY) < 40)
            move(b.clientX < a.clientX ? 'next' : 'previous')
        }}
      >
        <figure className={url ? 'illustrated' : 'cover'}>
          <AnimatePresence mode="wait">
            <motion.div
              className="scene-art"
              key={index + ':' + url + ':' + replay}
              initial={{ opacity: 0, x: reduced ? 0 : 16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0 }}
            >
              {url ? (
                <img className="generated" src={url} alt={meta.scene} />
              ) : (
                <>
                  <Sprite name={'dadi/' + pose} paused={paused} className="pose" />
                  <div className="step-art">
                    {props.slice(0, 3).map((a) => (
                      <Sprite key={a} name={a} alt={a.split('/')[1]} />
                    ))}
                    {index === count - 1 && dish && <Sprite name={'dishes/' + dish} alt={post.title} />}
                  </div>
                </>
              )}
            </motion.div>
          </AnimatePresence>
          {url &&
            !paused &&
            !reduced &&
            meta.effects?.map((effect) => <i key={effect} className={'cue-' + effect} />)}
          <figcaption>
            {url
              ? 'AI illustration'
              : pending
                ? 'Illustrating…'
                : image.error && key === image.key
                  ? 'Artwork unavailable'
                  : 'Illustrated guide'}
          </figcaption>
        </figure>
        <article>
          <small>
            {post.region}　/　{person(post.author).name}
            {local ? ' · Sample' : ''}
          </small>
          <h1>{post.title}</h1>
          <div className="chapter-meter">
            {post.steps.map((_, i) => (
              <i key={i} className={i <= index ? 'read' : ''} />
            ))}
          </div>
          <small>
            Step {index + 1} of {count} · {Math.round(((index + 1) * 100) / count)}%　
            {paused ? 'Paused' : meta?.title}
          </small>
          <motion.h2
            key={index + '-' + replay}
            initial={{ opacity: reduced ? 1 : 0.3 }}
            animate={{ opacity: 1 }}
            aria-live="polite"
          >
            {line}
          </motion.h2>
          <div className="row wraprow">
            {cues.map((c) => (
              <button className="secondary" key={c.text} onClick={() => openSheet(c)}>
                <Sprite name={'dadi/' + c.pose} />
                {c.text}
              </button>
            ))}
          </div>
          {meta && (
            <>
              <p>AI tip · {meta.explanation}</p>
              <p>{[meta.duration, meta.heat, ...meta.utensils].filter(Boolean).join(' · ')}</p>
              {meta.expected && <p>Look for {meta.expected}</p>}
              {meta.safety && <p>{meta.safety}</p>}
            </>
          )}
          {linked && (
            <p>Alexa requests enabled · Say “next”, “repeat” or “pause” in the linked skill.</p>
          )}
          {post.memory && (
            <details>
              <summary>From the family kitchen</summary>
              <p>{post.memory}</p>
            </details>
          )}
          <nav aria-label="Chapter controls">
            <button aria-label="Previous" disabled={paused || !index} onClick={() => move('previous')}>
              <ChevronLeft />
            </button>
            <button onClick={() => move('repeat')}>
              <RotateCcw size={17} />
              Repeat
            </button>
            <button
              aria-label={paused ? 'Resume' : 'Pause'}
              onClick={() => move(paused ? 'resume' : 'pause')}
            >
              {paused ? <Play /> : <Pause />}
            </button>
            {index + 1 < count ? (
              <button className="primary" disabled={paused} onClick={() => move('next')}>
                Next <ChevronRight />
              </button>
            ) : (
              <Link className="primary" to={'/recipe/' + id}>
                Done
              </Link>
            )}
          </nav>
          {problem && <p role="alert">{problem}</p>}
          <div className="row wraprow">
            <button className="secondary" onClick={() => openSheet({ all: true })}>
              Read All
            </button>
            <button className="secondary" onClick={() => openSheet({ echo: true })}>
              <Sprite name="ui/alexa-dot" />
              Send to Echo
            </button>
          </div>
          {sheet && (
            <Dialog
              title={sheet.all ? 'Method' : sheet.echo ? 'Cook with Alexa' : sheet.text}
              subtitle={post.title}
              onClose={() => openSheet(null)}
            >
              {sheet.all ? (
                <ol>
                  {post.steps.map((step, i) => (
                    <li key={i}>
                      <button
                        disabled={paused}
                        onClick={() => {
                          move('jump', i)
                          openSheet(null)
                        }}
                      >
                        {i + 1}. {step}
                      </button>
                    </li>
                  ))}
                </ol>
              ) : sheet.echo ? (
                <>
                  <Sprite name="dadi/listening" />
                  {production && !local ? (
                    <>
                      <p>
                        Link your account in the Alexa app, enable this recipe here, then say “Alexa,
                        open Andaaz Kitchen”.
                      </p>
                      <button className="primary" onClick={() => move(linked ? 'unlink' : 'link')}>
                        {linked ? 'Disable Alexa requests' : 'Enable Alexa requests'}
                      </button>
                    </>
                  ) : (
                    <p>
                      Alexa requires a signed-in recipe and a deployed, linked skill. Browser voice is
                      available on supported devices.
                    </p>
                  )}
                </>
              ) : (
                <>
                  <Sprite name={'dadi/' + sheet.pose} />
                  <p>{sheet.hint}</p>
                  <p>{line}</p>
                </>
              )}
            </Dialog>
          )}
          <details>
            <summary>{meta?.ingredients?.length ? 'This chapter' : 'Recipe ingredients'}</summary>
            <ul>
              {(meta?.ingredients?.length ? meta.ingredients : post.ingredients).map((item, i) => (
                <li key={i}>{item}</li>
              ))}
            </ul>
          </details>
          <details>
            <summary>Cooking timer</summary>
            <KitchenTimer />
          </details>
          {author && book.provider && !book.provider.enabled && (
            <p>New illustrations are unavailable. The image service needs configuration.</p>
          )}
          {author && (
            <details open={pending || undefined}>
              <summary>
                Illustrations · {ready}/{count} ready
              </summary>
              {pending && <progress max={count} value={ready} />}
              {assets.map((a) => (
                <p key={a.index}>
                  {a.index + 1} · {a.status} {a.error}
                </p>
              ))}
              {book.provider?.enabled ? (
                <>
                  <p>
                    Nova Lite + {book.provider.model} · Paid generation · three attempts per chapter
                    maximum
                  </p>
                  {!assets.length && count <= 12 && (
                    <button disabled={busy} onClick={() => generate(false)}>
                      Illustrate all chapters
                    </button>
                  )}
                  <button
                    disabled={busy || pending || active?.attempts >= 3}
                    onClick={() => generate(true)}
                  >
                    {active ? 'Regenerate' : 'Illustrate'} this chapter
                  </button>
                </>
              ) : (
                <p>Image provider unavailable. Check worker configuration.</p>
              )}
            </details>
          )}
          {author && post.scope === 'family' && !post.media && !post.parent && !post.comments.length && (
            <button
              className="text-button"
              onClick={() => {
                if (
                  confirm('Publish this family recipe, memory and illustrations to all signed-in cooks?')
                )
                  send('/action', { action: 'publishStory', id, consent: true })
              }}
            >
              Publish reviewed story
            </button>
          )}
        </article>
      </main>
    </div>
  )
}
