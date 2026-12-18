import { useEffect, useRef } from 'react'
import { X } from 'lucide-react'

export default function Dialog({ title, subtitle, onClose, children }) {
  const ref = useRef(null)

  useEffect(() => {
    const dialog = ref.current
    dialog.showModal()
    return () => dialog.close()
  }, [])

  return (
    <dialog ref={ref} aria-labelledby="dialog-title" onCancel={onClose}
      onClick={event => { if (event.target === ref.current) onClose() }}>
      <div className="dialog-inner">
        <button aria-label="Close" className="close-button" onClick={onClose}><X size={21} /></button>
        <p className="eyebrow">{subtitle}</p>
        <h2 id="dialog-title" className="mt-2 mb-5">{title}</h2>
        {children}
      </div>
    </dialog>
  )
}
