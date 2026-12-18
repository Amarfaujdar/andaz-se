import { useState } from 'react'
import { Scene } from '../scenes/Scene'
const swaps = [
  ['ghee', 'Neutral oil changes the aroma.'],
  ['butter', 'Try ghee for a nuttier finish.'],
  ['paneer', 'Firm tofu is a different texture.'],
  ['sugar', 'Jaggery changes sweetness and colour.'],
  ['milk', 'Unsweetened oat drink will change the richness.'],
]
export default function Ingredients({ post, format, seek }) {
  const [active, pick] = useState(0),
    [explode, toggle] = useState(false)
  const [open, show] = useState(false)
  const line = post.ingredients[active]
  if (!line) return null
  const term = line.toLowerCase().split(' ').at(-1)
  const step = post.steps.findIndex((s) => s.toLowerCase().includes(term))
  return (
    <div className="ingredient-view">
      <button className="text-button" aria-expanded={open} onClick={() => show(!open)}>
        {open ? 'Close model' : 'Inspect ingredients in 3D'}
      </button>
      {open && (
        <>
          <div className="scene">
            <Scene
              type="dish"
              items={post.ingredients}
              selected={active}
              pick={pick}
              explode={explode}
            />
          </div>
          <button className="secondary" onClick={() => toggle(!explode)}>
            {explode ? 'Reassemble' : 'Separate layers'}
          </button>
          <p className="subtle">
            Illustrative model. Shapes and sizes are symbolic, not measured portions.
          </p>
          <div className="tabs">
            {post.ingredients.map((s, i) => (
              <button key={i} onClick={() => pick(i)} aria-pressed={active === i}>
                {format(s)}
              </button>
            ))}
          </div>
          <h3>{format(line)}</h3>
          <p>Measurement confidence unavailable. Check the source recipe.</p>
          <p>
            {swaps.find(([name]) => line.toLowerCase().includes(name))?.[1] ||
              'No substitution recorded.'}
          </p>
          {step >= 0 && <p>{post.steps[step]}</p>}
          {post.media && post.times?.[step] != null && (
            <button className="text-button" onClick={() => seek(post.times[step])}>
              Replay matching instruction
            </button>
          )}
        </>
      )}
    </div>
  )
}
