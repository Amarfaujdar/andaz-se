import { useEffect, useState, useRef } from 'react'
import { manifest } from '../utils/resolveSprites'
import { useReducedMotion } from 'motion/react'

const shortcuts = {
  pot: 'kitchenware/handi',
  hello: 'dadi/greeting',
  stir: 'dadi/stirring',
  spices: 'dadi/masala-dabba',
  box: 'kitchenware/masala-dabba',
  chai: 'dishes/chai',
  bell: 'ui/bell',
  heart: 'ui/heart',
}

export function resolveSprite(data, name) {
  const [group, id] = (Object.hasOwn(shortcuts, name) ? shortcuts[name] : name).split('/')
  const category = data?.categories[group]
  if (!category) return
  const loop = category.loops?.[id]
  const frames = (loop?.frames || [id])
    .map((key) => {
      const sprite =
        category.sprites[key] || Object.values(category.sprites).find((s) => s.aliases?.includes(key))
      if (sprite && /^[^/\\]+\.png$/i.test(sprite.file)) return category.basePath + encodeURIComponent(sprite.file)
    })
    .filter(Boolean)
  if (frames.length) return { frames, fps: loop?.fps || 6 }
}

export default function Sprite({ name, className = '', alt = '', paused = false }) {
  const ref = useRef(null)
  const [failed, setFailed] = useState('')
  const [frame, advance] = useState(0)
  const reduce = useReducedMotion()
  const art = resolveSprite(manifest, name)
  const src = art?.frames[frame % art.frames.length]
  const length = art?.frames.length
  useEffect(() => {
    if (!ref.current || !length || length < 2 || paused || reduce || !window.IntersectionObserver) return
    let timer
    const observer = new IntersectionObserver(([entry]) => {
      clearInterval(timer)
      if (entry.isIntersecting)
        timer = setInterval(() => advance((i) => (i + 1) % length), 1000 / art.fps)
    })
    observer.observe(ref.current)
    return () => {
      clearInterval(timer)
      observer.disconnect()
    }
  }, [name, failed, length, paused, reduce, art?.fps])
  if (!src || failed === name) return alt ? <span className="cue">{alt}</span> : null
  return (
    <img
      ref={ref}
      draggable={false}
      alt={alt}
      className={'sprite ' + className}
      src={src}
      onError={() => setFailed(name)}
    />
  )
}
