import { useEffect, useState, useRef } from 'react'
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
let request
export function resolveSprite(data, name) {
  const [group, id] = (shortcuts[name] || name).split('/')
  const category = data?.categories[group]
  if (!category) return
  const loop = category.loops?.[id]
  const frames = (loop?.frames || [id])
    .map((key) => {
      const sprite =
        category.sprites[key] || Object.values(category.sprites).find((s) => s.aliases?.includes(key))
      if (sprite && /^[\w-]+\.png$/.test(sprite.file)) return '/sprites/' + group + '/' + sprite.file
    })
    .filter(Boolean)
  if (frames.length) return { frames, fps: loop?.fps || 6 }
}

export default function Sprite({ name, className = '', alt = '', paused = false }) {
  const ref = useRef(null)
  const [data, set] = useState(null),
    [frame, advance] = useState(0)
  const reduce = useReducedMotion()
  useEffect(() => {
    request ??= fetch('/sprites/manifest.json')
      .then((r) => r.json())
      .catch(() => null)
    request.then(set)
  }, [])
  const art = resolveSprite(data, name)
  const length = art?.frames.length
  useEffect(() => {
    if (!length || length < 2 || paused || reduce || !window.IntersectionObserver) return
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
  }, [length, paused, reduce, art?.fps])
  return (
    <img
      ref={ref}
      draggable={false}
      alt={alt}
      className={'sprite ' + className}
      src={art?.frames[frame % length] || '/sprites/ui/sparkles.png'}
      onError={(e) => {
        if (!e.currentTarget.src.endsWith('sparkles.png'))
          e.currentTarget.src = '/sprites/ui/sparkles.png'
      }}
    />
  )
}
