import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import Transcription from './Transcription'
import { submitVideo, requestJob } from '../services/jobs'

vi.mock('../services/jobs', () => ({ submitVideo: vi.fn(), requestJob: vi.fn(), jobMessage: String }))
afterEach(cleanup)

it('shows a cached transcript and seeks to the word in the matching clip', async () => {
  requestJob.mockResolvedValueOnce({segments:[{start:15,end:15.5,text:'Ghee'}]})
  submitVideo.mockResolvedValueOnce({ id: 'one', status: 'COMPLETED', language: 'hi-IN',
    transcript: { text: 'घी', words: [{ start: 15, end: 15.5, text: 'घी' }] } })
  const player = { current: { play: vi.fn(async () => {}), scrollIntoView: vi.fn() } }
  render(<Transcription config={{ language: 'hi-IN', maxBytes: 1048576, maxSeconds: 60 }}
    player={player} setBusy={vi.fn()} clip={{ file: new File(['a'], 'a.mp4', { type: 'video/mp4' }) }} />)
  const button = screen.getByText(/Upload & transcribe/)
  expect(button.disabled).toBe(true)
  fireEvent.change(screen.getByLabelText(/access code/), { target: { value: 'local' } })
  fireEvent.click(button)
  fireEvent.click(await screen.findByText('0:15 · Ghee'))
  expect(player.current.currentTime).toBe(15)
  fireEvent.click(screen.getByText('हिन्दी · Original'))
  fireEvent.click(await screen.findByText('0:15 · घी'))
  expect(player.current.currentTime).toBe(15)
  expect(player.current.play).toHaveBeenCalledTimes(2)
})

it('shows an extracted caption recipe for silent videos and seeks to ingredient/step times', async () => {
  submitVideo.mockResolvedValueOnce({
    id: 'two', status: 'COMPLETED', language: 'hi-IN',
    transcript: { text: '', words: [] },
    recipe: {
      title: 'Caption recipe draft',
      source: 'Automatic caption reading',
      ingredients: [{ text: '2 tsp ghee', time: 4 }],
      steps: [{ text: 'Mix well', time: 10 }],
      note: 'Check captions against the video.',
    },
  })
  const player = { current: { play: vi.fn(async () => {}), scrollIntoView: vi.fn() } }
  render(<Transcription config={{ language: 'hi-IN', maxBytes: 1048576, maxSeconds: 60 }}
    player={player} setBusy={vi.fn()} clip={{ file: new File(['a'], 'silent.mp4', { type: 'video/mp4' }) }} />)
  fireEvent.change(screen.getByLabelText(/access code/), { target: { value: 'local' } })
  fireEvent.click(screen.getByText(/Upload & transcribe/))
  expect(await screen.findByText('2 tsp ghee')).toBeTruthy()
  fireEvent.click(screen.getByText('0:10'))
  expect(player.current.currentTime).toBe(10)
  expect(player.current.play).toHaveBeenCalledOnce()
})
