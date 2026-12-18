import { useEffect, useState } from 'react'
import Sprite from './Sprite'
import { spriteKey } from '../utils/resolveSprites'
import { useKitchen } from './state'
export const dishes = [
  ['Halwa', 'gajar-ka-halwa', /gajar.*halwa|carrot halwa|गाजर.*हलवा/i],
  ['Paratha', 'aloo-parantha', /aloo para[n]?tha|आलू.*पराठ/i],
  ['Chai', 'chai', /\bchai\b|चाय/i],
  ['Dal', 'dal-tadka', /dal tadka|tadka dal|दाल तड़का/i],
  ['Biryani', 'biryani', /biryani|बिरयानी/i],
  ['Sweets', 'jalebi', /jalebi|जलेबी/i],
  ['Snacks', 'samosa', /samosa|समोसा/i],
  ['Gulab jamun', 'gulab-jamun', /gulab jamun/i],
  ['Chole', 'chole-bhature', /chole bhature/i],
]
export const dishFor = (p) => spriteKey('dishes',p.dishKey || p.title) || dishes.find((d) => d[2].test(p.title))?.[1]
export default function DishArt({ post, cover = false }) {
  const { api } = useKitchen()
  const [art, set] = useState(null)
  const dish = dishFor(post)
  useEffect(() => {
    if (!cover || post.sample) return
    let live = true
    api('/chapters', { id: post.id, action: 'assets' })
      .then((b) => {
        const last = b.assets.find((a) => a.index === post.steps.length - 1 && a.available)
        if (live && last) return api('/chapters', { id: post.id, action: 'image', index: last.index })
      })
      .then((r) => {
        if (live && r) set({ id: post.id, data: r.data })
      })
      .catch(() => {})
    return () => {
      live = false
    }
  }, [post, api, cover])
  if (art?.id === post.id)
    return (
      <img
        className="sprite"
        src={'data:image/webp;base64,' + art.data}
        alt="AI illustration of the final step"
      />
    )
  return <Sprite name={dish ? 'dishes/' + dish : 'kitchenware/handi'} />
}
