import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import Home from './Home'
import { getHealth } from '../services/health'

vi.mock('../services/health', () => ({ getHealth: vi.fn() }))

beforeEach(() => {
  localStorage.clear()
  getHealth.mockResolvedValue({ status: 'ok', checks: { worker: 'ok', mongodb: 'disabled' } })
  HTMLDialogElement.prototype.showModal = function () { this.open = true }
  HTMLDialogElement.prototype.close = function () { this.open = false }
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

function showPage() {
  render(<MemoryRouter><Home /></MemoryRouter>)
}

it('reports real service state and lets the user retry after a failure', async () => {
  getHealth.mockRejectedValueOnce(new Error('connection refused'))
  showPage()
  fireEvent.click(await screen.findByText('API offline'))
  expect(await screen.findAllByText('Connected')).toHaveLength(2)
  expect(screen.getAllByText('Off')).toHaveLength(2)
  getHealth.mockResolvedValueOnce({ status: 'degraded', checks: { worker: 'timeout' } })
  fireEvent.click(screen.getByText('Check again'))
  expect(await screen.findByText('Timed out')).toBeTruthy()
  fireEvent.keyDown(document, { key: 'Escape' })
  expect(screen.queryByText('Check again')).toBeNull()
  expect(document.activeElement.textContent).toContain('Check services')
})

it('shows the written speech and action example on separate steps', async () => {
  showPage()
  fireEvent.click(screen.getAllByText('How it works')[0])
  expect(screen.getByText(/00:12/)).toBeTruthy()
  fireEvent.click(screen.getByText('Next'))
  expect(screen.getByText(/00:15/)).toBeTruthy()
  fireEvent.click(screen.getByText('Next'))
  expect(screen.getByText(/capacity is still unknown/)).toBeTruthy()
  fireEvent.click(screen.getByText('Done'))
  expect(screen.queryByRole('dialog')).toBeNull()
  await screen.findByText('Local mode')
})

it('filters saved samples and opens the sample recipe', async () => {
  showPage()
  fireEvent.click(screen.getByLabelText(/Bookmark Dadi/))
  fireEvent.click(screen.getByText('Saved (1)'))
  expect(screen.getAllByRole('article')).toHaveLength(1)
  fireEvent.click(screen.getByText(/Dadi’s Gajar/))
  const modal = within(screen.getByRole('dialog'))
  expect(modal.getByText(/Sample recipe/)).toBeTruthy()
  fireEvent.click(modal.getByLabelText('Close'))
  await screen.findByText('Local mode')
})

it('rejects invalid videos and releases the local URL when closed', async () => {
  const create = vi.fn(() => 'blob:local-example')
  const revoke = vi.fn()
  URL.createObjectURL = create
  URL.revokeObjectURL = revoke
  showPage()
  fireEvent.click(screen.getByText('Choose a video'))
  const file = screen.getByLabelText(/Drop a video/)
  fireEvent.change(file, { target: { files: [new File(['text'], 'notes.txt', { type: 'text/plain' })] } })
  expect(screen.getByRole('alert').textContent).toContain('MP4')
  expect(create).not.toHaveBeenCalled()
  fireEvent.change(file, { target: { files: [new File(['data'], 'dadi.mp4', { type: 'video/mp4' })] } })
  expect(screen.getByText('dadi.mp4')).toBeTruthy()
  fireEvent.click(screen.getByLabelText('Close'))
  expect(revoke).toHaveBeenCalledWith('blob:local-example')
  await screen.findByText('Local mode')
})
