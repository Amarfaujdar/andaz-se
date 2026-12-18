import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import VoiceGuide from './VoiceGuide'
import KitchenTimer from './KitchenTimer'
import Sensors from './Sensors'
import { requestJob } from '../services/jobs'

vi.mock('../services/jobs', () => ({ requestJob: vi.fn() }))
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

it('sample Alexa navigation uses no backend and preserves position across ingredients', () => {
  render(<VoiceGuide sample={{ id: 'demo', title: 'Tea', ingredients: 'Water', steps: ['Boil', 'Serve'] }} />)
  for (const command of ['Start over', 'Next', 'Ingredients', 'Repeat']) fireEvent.click(screen.getByText(command))
  expect(screen.getByText('Tea. Step 2 of 2. Serve')).toBeTruthy()
  expect(requestJob).not.toHaveBeenCalled()
})

it('timer uses elapsed time and resets', () => {
  vi.useFakeTimers()
  render(<KitchenTimer />)
  fireEvent.change(screen.getByLabelText('Minutes'), { target: { value: '0.1' } })
  fireEvent.click(screen.getByText('Start timer'))
  expect(screen.getByText('0:06')).toBeTruthy()
  fireEvent.click(screen.getByText('Reset timer'))
  expect(screen.getByText('Start timer')).toBeTruthy()
})

it('simulated readings remain labelled and navigate to the matching video offset', () => {
  const seek = vi.fn()
  render(<Sensors job={{ id: 'job', duration: 15, readings: [
    { offset: 2, device: 'simulator', simulated: true, grams: 40, capturedAt: 1 },
  ] }} seek={seek} />)
  expect(screen.getByText('Simulated')).toBeTruthy()
  fireEvent.click(screen.getByText('2s'))
  expect(seek).toHaveBeenCalledWith(2)
})
