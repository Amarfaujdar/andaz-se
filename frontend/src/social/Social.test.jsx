import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { KitchenProvider } from './state'
import { scale, Detail } from './Recipes'
import { samples } from './data'
import { Book } from './Discover'
import { Create } from './Studio'
import Landing from './Landing'
import { MotionConfig } from 'motion/react'

vi.mock('../hooks/useHealth', () => ({ default: () => ({ result: { mode: 'aws' } }) }))
afterEach(() => {
  cleanup()
  localStorage.clear()
})
function show(child) {
  render(
    <MemoryRouter>
      <MotionConfig reducedMotion="always">
        <KitchenProvider>{child}</KitchenProvider>
      </MotionConfig>
    </MemoryRouter>,
  )
}
it('lists recipes once and keeps one family management link', () => {
  show(<Landing />)
  expect(screen.getByText('Recipe deck')).toBeTruthy()
  expect(screen.getByText('Kitchen stories')).toBeTruthy()
  expect(screen.getAllByText(samples[0].title)).toHaveLength(1)
  fireEvent.click(screen.getByText('Family Only'))
  expect(screen.getByText('Our family recipes')).toBeTruthy()
  expect(screen.getAllByText('Manage family')).toHaveLength(1)
  expect(screen.queryByText('From the community')).toBeNull()
})
it('preserves qualitative instructions and scales numeric ingredient quantities', () => {
  expect(scale('½ tsp haldi', 8)).toBe('1 tsp haldi')
  expect(scale('1/4 cup milk', 2)).toBe('0.13 cup milk')
  expect(scale('Salt to taste', 2)).toBe('Salt to taste')
})
it('keeps sample reactions on this device and opens the saved cookbook', () => {
  show(<Detail post={samples[0]} />)
  fireEvent.click(screen.getByLabelText('Save recipe'))
  expect(screen.getByLabelText('Unsave')).toBeTruthy()
  cleanup()
  show(<Book />)
  expect(screen.getByText(samples[0].title)).toBeTruthy()
})
it('requires authentication to create a family recipe', () => {
  show(<Create />)
  expect(screen.getByLabelText('Development access code')).toBeTruthy()
  expect(screen.queryByText('Publish recipe')).toBeNull()
})
import { recommend } from './recommend'
it('uses saved ingredients to surface similar dishes locally', () => {
  const dishes = [
    { id: 'x', ingredients: ['carrot'] },
    { id: 'y', ingredients: ['cardamom'] },
    { id: 'z', ingredients: ['cardamom'] },
  ]
  expect(
    recommend(dishes, ['z'], [])
      .slice(0, 2)
      .map((d) => d.id),
  ).toEqual(['y', 'z'])
})
