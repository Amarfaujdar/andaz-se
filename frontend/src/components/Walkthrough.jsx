import { useState } from 'react'
import { ArrowRight, AudioLines, Hand, NotebookPen } from 'lucide-react'
import Dialog from './Dialog'

const examples = [
  { icon: AudioLines, label: '00:12 · What Dadi says', title: '“Thoda sa ghee daal do.”',
    copy: 'She asks for a little ghee. Her words alone don’t tell you how much.' },
  { icon: Hand, label: '00:15 · What Dadi does', title: 'Watch the spoon.',
    copy: 'A few seconds later, she adds two spoonfuls. The video gives “a little” a meaning in her kitchen.' },
  { icon: NotebookPen, label: 'A step for the cookbook', title: 'Add two spoonfuls of ghee.',
    copy: 'Keep both timestamps and ask the family to confirm the amount. The spoon’s capacity is still unknown.' },
]

export default function Walkthrough({ onClose }) {
  const [index, setIndex] = useState(0)
  const { icon: Icon, label, title, copy } = examples[index]
  const last = index === examples.length - 1
  return (
    <Dialog title="How it works" subtitle="Illustrated example · No AI running" onClose={onClose}>
      <div className="example" aria-live="polite">
        <div className="flex items-center gap-3 text-clay font-semibold"><Icon size={24} /> {label}</div>
        <h3 className="my-3 text-2xl">{title}</h3>
        <p>{copy}</p>
      </div>
      <div className="mt-5 flex items-center justify-between gap-3">
        {index > 0 ? <button className="text-button" onClick={() => setIndex(index - 1)}>Back</button> : <span>1 of 3</span>}
        <button className="primary" onClick={last ? onClose : () => setIndex(index + 1)}>
          {last ? 'Done' : 'Next'} {!last && <ArrowRight size={18} />}
        </button>
      </div>
    </Dialog>
  )
}
