import { expect, it } from 'vitest'
import { technique } from './techniques'

it('preserves an approximate measure and selects only mentioned props', () => {
  const scene = technique('Add thoda sa ghee to the kadhai')
  expect(scene.pose).toBe('thoda-sa-ghee')
  expect(scene.cues[0].text).toBe('thoda sa')
  expect(scene.assets).toEqual(['spices/ghee', 'kitchenware/kadhai'])
  expect(scene.cues[0].hint).not.toMatch(/\d/)
})
it('does not present chopping as grating or add absent ingredients', () => {
  const scene = technique('Grate the carrots')
  expect(scene.pose).not.toBe('chopping')
  expect(scene.assets).toEqual(['spices/carrot'])
  expect(technique('एक चुटकी केसर').pose).toBe('chutki-pinch')
  expect(technique('Stir until smooth').pose).toBe('stirring')
})
