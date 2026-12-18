import { useState, useEffect, useRef } from 'react'
import { Link, useLocation } from 'react-router-dom'
import {
  Minus,
  Plus,
  ArrowRight,
  Utensils,
  ChevronDown,
  ChevronUp,
  GitBranch,
  Sparkles,
  Play,
} from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { Original, LiveCamera } from './Media'
import { Actions, By, Grid, Comments, Follow, Empty, Head } from './ui'
import { useKitchen } from './state'
import { shortTime } from './data'
import VoiceGuide from '../components/VoiceGuide'
import Ingredients from './Ingredients'
import Together from './Together'
import KitchenTimer from '../components/KitchenTimer'
import { requestJob } from '../services/jobs'

const fractions = { '½': 0.5, '⅓': 1 / 3, '¼': 0.25, '¾': 0.75, '⅔': 2 / 3 }
export function scale(line, n) {
  if (n === 4) return line
  return line.replace(/^(\d+\/\d+|\d+(?:\.\d+)?|[½⅓¼¾⅔])(?=\s)/, (v) => {
    const [a, b] = v.split('/')
    const value = fractions[v] ?? Number(a) / Number(b || 1)
    return Number.isFinite(value) ? String(Math.round(((value * n) / 4) * 100) / 100) : v
  })
}
import DishArt from './DishArt'
export function Detail({ post }) {
  const { posts, me, action } = useKitchen()
  const [n, change] = useState(4)
  const [time, set] = useState(null)
  const { hash } = useLocation()
  useEffect(() => {
    if (hash === '#comments') document.getElementById('comments')?.scrollIntoView()
  }, [hash])
  const parent = posts.find((p) => p.id === post.parent)
  const children = posts.filter((p) => p.parent === post.id)
  return (
    <div className="page detail">
      <div className="split">
        <div className="visual sticky-media">
          <Link to="/book" className="text-button">
            ← Recipes
          </Link>
          {post.media ? (
            <Original post={post} time={time} />
          ) : (
            <div className="dish-hero">
              <DishArt post={post} cover />
            </div>
          )}
          <Actions post={post} />
          <By post={post} />
          {!post.media && (
            <p className="subtle">
              {post.sample ? 'Sample recipe' : 'Illustrative cover · original footage not shared'}
            </p>
          )}
        </div>
        <div className="stack">
          <small className="kicker">
            {post.region || 'Home kitchen'} · {post.time || post.kind} · {post.steps.length} steps
          </small>
          <h1>{post.title}</h1>
          <p className="memory">{post.memory}</p>
          {post.parent && (
            <p>
              {post.kind === 'recreation' ? 'Cooked from' : 'Remixed from'}{' '}
              {parent ? (
                <Link className="text-button" to={'/recipe/' + parent.id}>
                  {parent.title}
                </Link>
              ) : (
                post.credit
              )}
            </p>
          )}
          <div className="row wraprow">
            {post.steps.length > 0 && (
              <Link className="primary" to={'/visual/' + post.id}>
                Start Cooking
              </Link>
            )}
            <button
              className="text-button"
              onClick={() => document.getElementById('method').scrollIntoView()}
            >
              Read All
            </button>
            {post.steps.length > 0 && (
              <Link className="text-button" to={'/visual/' + post.id + '#echo'}>
                Send to Echo
              </Link>
            )}
            <Link className="secondary" to={'/cook/' + post.id}>
              <Utensils size={17} />
              Cook Like Dadi
            </Link>
            <Link className="secondary" to={'/create?parent=' + post.id}>
              <GitBranch size={17} />
              Remix
            </Link>
          </div>
          <div className="row between">
            <h2>Ingredients</h2>
            <div className="row">
              <button
                className="icon"
                disabled={n <= 1}
                aria-label="Decrease"
                onClick={() => change(n - 1)}
              >
                <Minus />
              </button>
              {post.sample ? n + ' servings' : n / 4 + '×'}
              <button
                className="icon"
                disabled={n >= 40}
                aria-label="Increase"
                onClick={() => change(n + 1)}
              >
                <Plus />
              </button>
            </div>
          </div>
          <div className="lines">
            {post.ingredients.map((s, i) => (
              <label key={i}>
                <input type="checkbox" />
                {scale(s, n)}
              </label>
            ))}
          </div>
          {!!post.ingredients.length && (
            <small>Only leading numeric quantities scale. Check units before cooking.</small>
          )}
          <Ingredients post={post} format={(s) => scale(s, n)} seek={set} />
          <h2 id="method">Method</h2>
          <ol className="instructions">
            {post.steps.map((s, i) => (
              <li key={i}>
                {s}{' '}
                {post.media && post.times?.[i] != null && (
                  <button className="word" onClick={() => set(post.times[i])}>
                    <Play size={13} />
                    {shortTime(post.times[i])}
                  </button>
                )}
              </li>
            ))}
          </ol>
          <Link to={'/create?kind=recreation&parent=' + post.id} className="secondary">
            I cooked this <ArrowRight size={17} />
          </Link>
          {post.job && (
            <Link className="text-button" to={'/studio?job=' + post.job}>
              Review in Studio
            </Link>
          )}
          {post.author === me && (
            <div className="row wraprow">
              {post.scope === 'public' && (
                <button onClick={() => action('private', post.id)} className="text-button">
                  Make private & hide video
                </button>
              )}
              <button
                className="text-button"
                onClick={() => {
                  if (confirm('Remove this post? The source job will remain.')) action('delete', post.id)
                }}
              >
                Remove post
              </button>
            </div>
          )}
          <Comments post={post} />
        </div>
      </div>
      <h2 className="section-gap">Recipe lineage & recreations</h2>
      <Grid items={children} empty="No remixes or recreations yet." />
    </div>
  )
}
export function Cook({ post }) {
  const reference = useRef()
  const [i, set] = useState(0)
  const { token, production } = useKitchen()
  const [reading, update] = useState(null)
  const [error, fail] = useState(false)
  useEffect(() => {
    if (!post.job) return
    const c = new AbortController()
    const poll = async () => {
      try {
        const job = await requestJob(
          production ? 'session' : token,
          '/' + post.job,
          'GET',
          undefined,
          c.signal,
        )
        if (!c.signal.aborted) {
          update(job.readings?.sort((a, b) => b.capturedAt - a.capturedAt)[0])
          fail(false)
        }
      } catch {
        if (!c.signal.aborted) fail(true)
      }
    }
    poll()
    const t = setInterval(poll, 5000)
    return () => {
      clearInterval(t)
      c.abort()
    }
  }, [post.job, token, production])
  return (
    <div className="page">
      <Head sprite="stir" title={post.title} tag="Cook Like Dadi">
        <Link to={'/recipe/' + post.id}>View recipe</Link>
        <Link to={'/visual/' + post.id}>Visual steps</Link>
      </Head>
      <div className="split cook">
        <div className="visual stack">
          <Original reference={reference} post={post} time={post.times?.[i]} />
          <LiveCamera key={i} post={post} reference={reference} />
        </div>
        <div className="stack">
          <small className="kicker">
            Step {i + 1} of {post.steps.length}
          </small>
          <progress value={i + 1} max={post.steps.length} />
          <motion.h2 key={i} initial={{ y: 10 }} animate={{ y: 0 }} aria-live="polite">
            {post.steps[i]}
          </motion.h2>
          <div className="row">
            <button className="secondary" disabled={!i} onClick={() => set(i - 1)}>
              Previous
            </button>
            {i === post.steps.length - 1 ? (
              <Link className="primary" to={'/create?kind=recreation&parent=' + post.id}>
                I cooked this
              </Link>
            ) : (
              <button className="primary" onClick={() => set(i + 1)}>
                Next step <ArrowRight />
              </button>
            )}
          </div>
          <details>
            <summary>Ingredient checklist</summary>
            <div className="lines">
              {post.ingredients.map((s, j) => (
                <label key={j}>
                  <input type="checkbox" />
                  {s}
                </label>
              ))}
            </div>
          </details>
          <KitchenTimer />
          {!post.sample && <Together post={post} step={i} set={set} />}
          <VoiceGuide
            sample={{ ...post, ingredients: post.ingredients.join(', ') }}
            index={i}
            onStep={set}
          />
          <h3>Kitchen scale</h3>
          <p>
            {error
              ? 'Readings unavailable'
              : reading
                ? (reading.simulated ? 'Simulated' : 'Last recorded') +
                  ' · ' +
                  (reading.grams != null ? reading.grams + ' g' : reading.celsius + ' °C') +
                  ' · ' +
                  new Date(reading.capturedAt).toLocaleString()
                : post.job
                  ? 'No readings yet. Checking every 5 seconds.'
                  : 'No paired clip in this kitchen.'}
          </p>
        </div>
      </div>
    </div>
  )
}
export function Reels({ story, id }) {
  const { posts } = useKitchen()
  const list = story ? posts : [...posts].sort((a, b) => Number(b.media) - Number(a.media))
  const [i, set] = useState(
    Math.max(
      0,
      list.findIndex((p) => p.id === id),
    ),
  )
  const p = list[i] || list[0]
  const last = useRef(0)
  useEffect(() => {
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previous
    }
  }, [])
  function move(d) {
    set((v) => (v + d + list.length) % list.length)
  }
  useEffect(() => {
    function key(e) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowRight') move(1)
      if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') move(-1)
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [list.length])
  return (
    <div
      className="reels"
      onWheel={(e) => {
        if (Math.abs(e.deltaY) > 22 && Date.now() - last.current > 700) {
          last.current = Date.now()
          move(Math.sign(e.deltaY))
        }
      }}
    >
      <AnimatePresence mode="wait">
        <motion.div
          className={'reel ' + (p.media ? 'movie' : '')}
          key={p.id}
          initial={{ y: 28, opacity: 0.35 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -22, opacity: 0 }}
          drag="y"
          dragConstraints={{ top: 0, bottom: 0 }}
          onDragEnd={(_, info) => {
            if (Math.abs(info.offset.y) > 55) move(info.offset.y < 0 ? 1 : -1)
          }}
        >
          <Original post={p} playing />
          <div className="reel-info">
            <div className="row between">
              <By post={p} />
              <Follow id={p.author} />
            </div>
            <h2>{p.title}</h2>
            <p>{p.memory}</p>
            <div className="row wraprow">
              <Link className="primary" to={'/recipe/' + p.id}>
                See recipe
              </Link>
              <Link to={'/cook/' + p.id}>Cook along</Link>
            </div>
            <Link className="mini" to={p.job ? '/studio?job=' + p.job : '/studio'}>
              <Sparkles size={16} />
              {p.job ? 'Review extraction' : 'Extract a recipe from your own video'}
            </Link>
            <details>
              <summary>Ingredients & remix</summary>
              <div className="stack">
                {p.ingredients.map((s, j) => (
                  <label key={j}>
                    <input type="checkbox" /> {s}
                  </label>
                ))}
                <Link to={'/create?parent=' + p.id}>Remix this recipe</Link>
              </div>
            </details>
            <Actions post={p} />
          </div>
        </motion.div>
      </AnimatePresence>
      <div className="reel-nav">
        <button className="icon" aria-label="Previous story" onClick={() => move(-1)}>
          <ChevronUp />
        </button>
        <button className="icon" aria-label="Next story" onClick={() => move(1)}>
          <ChevronDown />
        </button>
      </div>
    </div>
  )
}
