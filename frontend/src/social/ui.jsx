import Sprite from './Sprite'
import { useState, useId } from 'react'
import { Link } from 'react-router-dom'
import {
  Heart,
  Bookmark,
  MessageCircle,
  Send,
  Plus,
  Clock3,
  ArrowUpRight,
  Lock,
  Globe2,
} from 'lucide-react'
import { motion } from 'motion/react'
import { useKitchen } from './state'
import { picture } from './data'
export function Avatar({ who }) {
  return who.avatar ? (
    <img className="face" alt="" src={who.avatar} />
  ) : (
    <span className="face initials">{who.name.slice(0, 1)}</span>
  )
}
export function By({ post }) {
  const { person } = useKitchen(),
    who = person(post.author)
  return (
    <Link to={'/creator/' + who.id} className="by">
      <Avatar who={who} />
      <span>
        {who.name}
        <small>
          {post.region || 'Home kitchen'} ·{' '}
          {post.sample ? 'Sample' : post.scope === 'family' ? 'Family only' : 'Community'}
        </small>
      </span>
    </Link>
  )
}
export function Follow({ id }) {
  const { following, me, action } = useKitchen(),
    yes = following.includes(id)
  if (id === me) return null
  return (
    <button className="follow" onClick={() => action('follow', id, !yes)}>
      {!yes && <Plus size={14} />}
      {yes ? 'Following' : 'Follow'}
    </button>
  )
}
export function Save({ post }) {
  const { saved, action } = useKitchen(),
    yes = saved.includes(post.id)
  function save(e) {
    if (!yes && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const from = e.currentTarget.getBoundingClientRect()
      const to = document.querySelector('.mainnav a[href="/book"]')?.getBoundingClientRect()
      if (to) {
        const image = new Image()
        image.src = picture(post)
        Object.assign(image.style, {
          position: 'fixed',
          width: '70px',
          height: '54px',
          objectFit: 'cover',
          zIndex: 80,
          borderRadius: '6px',
          pointerEvents: 'none',
          left: from.x + 'px',
          top: from.y + 'px',
        })
        document.body.append(image)
        const dx = to.x - from.x,
          dy = to.y - from.y
        image.animate(
          [
            { transform: 'scale(.6)' },
            { transform: 'translate(' + dx * 0.55 + 'px,' + (dy * 0.5 - 90) + 'px) rotate(12deg)' },
            { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(.15)', opacity: 0 },
          ],
          { duration: 630, easing: 'ease-in-out' },
        ).onfinish = () => image.remove()
      }
    }
    action('save', post.id, !yes)
  }
  return (
    <motion.button
      whileTap={{ scale: 0.8 }}
      aria-label={yes ? 'Unsave' : 'Save recipe'}
      aria-pressed={yes}
      onClick={save}
    >
      <Bookmark fill={yes ? 'currentColor' : 'none'} />
    </motion.button>
  )
}
export function Actions({ post }) {
  const { action, say } = useKitchen()
  const url = '/recipe/' + post.id
  async function share() {
    const link = location.origin + url
    try {
      if (navigator.share) await navigator.share({ title: post.title, url: link })
      else {
        await navigator.clipboard.writeText(link)
        say(post.scope === 'family' ? 'Link copied. Family access required.' : 'Recipe link copied.')
      }
    } catch (e) {
      if (e.name !== 'AbortError') say('Copy the recipe address from your browser.')
    }
  }
  return (
    <div className="actions">
      <motion.button
        whileTap={{ scale: 1.3 }}
        aria-label="Like"
        aria-pressed={!!post.liked}
        onClick={() => action('like', post.id, !post.liked)}
      >
        <Heart fill={post.liked ? 'currentColor' : 'none'} />
        {post.count || ''}
      </motion.button>
      <Link to={url + '#comments'} aria-label="Comments">
        <MessageCircle />
        {post.comments.length || ''}
      </Link>
      <button onClick={share} aria-label="Share link">
        <Send />
      </button>
      <Save post={post} />
    </div>
  )
}
import DishArt, { dishFor } from './DishArt'
export function Tile({ post }) {
  const who = useKitchen().person(post.author)
  return (
    <motion.article
      className="tile"
      whileHover={{ y: -4 }}
      transition={{ type: 'spring', stiffness: 230, damping: 20 }}
    >
      <Link to={'/recipe/' + post.id} className="poster">
        {dishFor(post) ? (
          <DishArt post={post} />
        ) : (
          <motion.img
            layoutId={'picture' + post.id}
            src={picture(post)}
            loading="lazy"
            alt={post.sample ? post.title : 'Illustrative cover'}
          />
        )}
        <span>
          {post.time ? (
            <>
              <Clock3 />
              {post.time}
            </>
          ) : post.scope === 'family' ? (
            <>
              <Lock />
              Family
            </>
          ) : (
            <>
              <Globe2 />
              Shared
            </>
          )}
        </span>
      </Link>
      <div className="tile-info">
        <Link to={'/recipe/' + post.id}>
          <h3>{post.title}</h3>
        </Link>
        <Save post={post} />
      </div>
      <Link className="mini" to={'/creator/' + post.author}>
        <Avatar who={who} />
        {who.name} · {post.sample ? 'Sample' : 'Illustrative cover'}
      </Link>
    </motion.article>
  )
}
export function Grid({ items, empty = 'No recipes here yet.' }) {
  return items.length ? (
    <div className="tile-grid">
      {items.map((p) => (
        <Tile post={p} key={p.id} />
      ))}
    </div>
  ) : (
    <Empty title={empty} />
  )
}
export function Empty({ title, children }) {
  return (
    <div className="empty">
      <h3>{title}</h3>
      {children || (
        <Link className="text-button" to="/explore">
          Explore recipes <ArrowUpRight size={16} />
        </Link>
      )}
    </div>
  )
}
export function Head({ tag, title, children, sprite }) {
  return (
    <div className="heading">
      <div>
        <small className="kicker">
          {sprite && <Sprite name={sprite} />}
          {tag}
        </small>
        <h1>{title}</h1>
      </div>
      {children}
    </div>
  )
}
export function Tabs({ items, value, change }) {
  const slider = useId()
  return (
    <div className="tabs">
      {items.map((i) => (
        <button aria-pressed={i === value} key={i} onClick={() => change(i)}>
          {value===i && <motion.span className="tab-slide" layoutId={slider} transition={{type:'spring',stiffness:420,damping:34}}/>}
          {i}
        </button>
      ))}
    </div>
  )
}
export function Connect() {
  return (
    <Empty title="Open your private kitchen">
      <Link to="/settings" className="primary">
        Connect account
      </Link>
    </Empty>
  )
}
export function Comments({ post }) {
  const { person, action } = useKitchen()
  const [text, set] = useState('')
  return (
    <section id="comments" className="stack">
      <h2>Kitchen notes</h2>
      {post.comments.map((c, i) => (
        <p key={i}>
          <b>{c.author === 'preview' ? 'You' : person(c.author).name}</b> {c.text}
        </p>
      ))}
      <form
        className="row"
        onSubmit={(e) => {
          e.preventDefault()
          if (text.trim()) action('comment', post.id, null, text, () => set(''))
        }}
      >
        <input
          className="cloud-field"
          value={text}
          placeholder={post.sample ? 'Add a note on this device' : 'Add a comment'}
          maxLength={500}
          onChange={(e) => set(e.target.value)}
        />
        <button className="primary">Post</button>
      </form>
    </section>
  )
}
