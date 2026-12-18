import manifest from '../../public/sprites/manifest.json'
import type { RecipeStep } from '../types/recipe'

export { manifest }
const normalize = (s: string) => s.trim().toLowerCase().replace(/[\s_-]+/g, '-')
const actions = new Map(Object.entries({
  chop:'chopping', grate:'chopping', crush:'crushing', pound:'crushing',
  saute:'stirring', 'sauté':'stirring', stir:'stirring', simmer:'simmering-idle',
  roll:'rolling-roti', flip:'flipping-roti', ghee:'thoda-sa-ghee',
  taste:'tasting', serve:'serving', done:'clapping',
}))
const gestures = [
  [/thoda sa|little bit/i,'thoda-sa-spoon'], [/ek chutki|pinch/i,'chutki-pinch'],
  [/drizzle/i,'drizzle-pour'], [/ek mutthi|handful/i,'mutthi-handful'],
  [/katori|bowl/i,'katori-measure'],
] as const

export function spriteKey(category: keyof typeof manifest.categories, name: string) {
  const key = normalize(name)
  const sprites: Record<string, {file:string; aliases?: string[]}> = manifest.categories[category].sprites
  if (Object.hasOwn(sprites,key)) return key
  return Object.keys(sprites).find(k => sprites[k].aliases?.some(a => normalize(a) === key)) ?? null
}

export function resolveStepVisuals(step: Partial<RecipeStep>) {
  const pose = actions.get(normalize(step.action ?? '')) ?? 'simmering-idle'
  const dadi = Object.hasOwn(manifest.categories.dadi.loops,pose)
    ? {loop:pose} : {pose:spriteKey('dadi',pose) ?? 'simmering-idle'}
  const flame = ['high','low'].includes(step.heat ?? '') ? spriteKey('ui','flame-'+step.heat) : null
  const ingredients = (step.ingredients ?? []).map(({name,cue}) => ({
    label:name, cue, spiceSprite:spriteKey('spices',name),
    gestureSprite:spriteKey('dadi',gestures.find(([pattern]) => pattern.test(cue))?.[1] ?? ''),
  }))
  const ware = (step.kitchenware ?? []).map(k => spriteKey('kitchenware',k)).filter(Boolean)
  return {dadi,flame,ingredients,ware}
}
