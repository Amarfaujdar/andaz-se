import { ChevronDown, RefreshCw } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

const labels = {
  ok: 'Connected',
  disabled: 'Off',
  unavailable: 'Unavailable',
  timeout: 'Timed out',
  invalid: 'Unexpected reply',
}

export default function LocalStatus({ result, refresh }) {
  const cloud = result?.mode === 'aws'
  const [open, setOpen] = useState(false)
  const panel = useRef(null)
  const status = result?.status ?? 'checking'

  useEffect(() => {
    if (!open) return
    function closeOutside(event) {
      if (!panel.current.contains(event.target)) setOpen(false)
    }
    // The refresh button can lose focus while disabled during a check.
    function closeOnEscape(event) {
      if (event.key !== 'Escape') return
      setOpen(false)
      panel.current.querySelector('button').focus()
    }
    document.addEventListener('pointerdown', closeOutside)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOutside)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [open])

  return (
    <div ref={panel} className="relative z-10">
      <button className="status-toggle" aria-expanded={open} aria-controls="local-services"
        onClick={() => {
          if (!open) refresh()
          setOpen(!open)
        }}>
        <span className={`dot ${status}`} />
        {status === 'offline' ? 'API offline' : status === 'degraded' ? 'Check services' : cloud ? 'AWS · Sydney' : 'Local mode'}
        <ChevronDown size={15} aria-hidden="true" />
      </button>
      {open && (
        <section id="local-services" className="status-panel" aria-label="Local services">
          <h2 className="text-xl">Local services</h2>
          <dl aria-live="polite">
            <div><dt>Express API</dt><dd>{!result ? 'Checking…' : result.checks ? 'Connected' : 'Unavailable'}</dd></div>
            <div><dt>AI worker</dt><dd>{labels[result?.checks?.worker] ?? '—'}</dd></div>
            <div><dt>MongoDB</dt><dd>{labels[result?.checks?.mongodb] ?? '—'}</dd></div>
            <div><dt>AWS</dt><dd>{cloud ? 'Configured' : 'Off'}</dd></div>
          </dl>
          <p>{cloud ? 'Service health covers local processes. Transcribe access is checked before upload.' :
            'Local preview only. Videos stay in your browser.'}</p>
          <button className="text-button mt-4" onClick={refresh} disabled={!result}>
            <RefreshCw size={15} aria-hidden="true" /> Check again
          </button>
        </section>
      )}
    </div>
  )
}
