import { it,expect } from 'vitest'
import { manifest, resolveStepVisuals } from './resolveSprites'
import { resolveSprite } from '../social/Sprite'

it('resolves numbered frames and normalized names from the generated manifest',()=>{
  expect(resolveSprite(manifest,'stir').frames).toHaveLength(3)
  expect(resolveSprite(manifest,'ui/pot-loader').frames).toHaveLength(4)
  const visual=resolveStepVisuals({action:'SAUTE',heat:'low',kitchenware:['Kulhad','Kadhai'],
    ingredients:[{name:'Black Pepper',cue:'ek chutki'}]})
  expect(visual.dadi.loop).toBe('stirring')
  expect(visual.flame).toBe('flame-low')
  expect(visual.ware).toEqual(['kullhad','kadhai'])
  expect(visual.ingredients[0].gestureSprite).toBe('chutki-pinch')
  expect(visual.ingredients[0].spiceSprite).toBe('black-pepper')
})
it('keeps unknown ingredients readable and degrades unknown actions to idle',()=>{
  const visual=resolveStepVisuals({action:'unknown',ingredients:[{name:'unlisted',cue:'2 katori'}]})
  expect(visual.dadi.pose).toBe('simmering-idle')
  expect(visual.ingredients[0]).toMatchObject({label:'unlisted',spiceSprite:null,gestureSprite:'katori-measure'})
})
