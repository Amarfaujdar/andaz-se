import { useEffect, useRef, useState } from 'react'
import { Video, ShieldCheck } from 'lucide-react'
import Dialog from './Dialog'
import Transcription from './Transcription'

const allowedTypes = ['video/mp4', 'video/webm', 'video/quicktime']
const maxSize = 250 * 1024 * 1024

export default function VideoPreview({ onClose, cloud }) {
  const player = useRef(null)
  const [busy, setBusy] = useState(false)
  const [clip, setClip] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    // Release the browser's reference as soon as the clip changes or the dialog closes.
    return () => { if (clip) URL.revokeObjectURL(clip.url) }
  }, [clip])

  function chooseFile(file) {
    if (!file || busy) return
    setClip(null)
    setError('')
    if (!allowedTypes.includes(file.type) || !file.size || file.size > maxSize) {
      setError('Choose a non-empty MP4, WebM or MOV file up to 250 MB.')
      return
    }
    setClip({ name: file.name, file, url: URL.createObjectURL(file) })
  }

  return (
    <Dialog title={cloud ? 'Transcribe a cooking video' : 'Preview a cooking video'}
      subtitle={cloud ? 'AWS · Sydney' : 'Local preview'} onClose={onClose}>
      <p className="mb-5">{cloud ? 'Preview on this device first. Choose a language and confirm to send your clip.' :
        'Watch a clip on this device. Start the app in AWS mode to request transcription.'}</p>
      {clip && (
        <>
          <video ref={player} key={clip.url} src={clip.url} controls playsInline preload="metadata"
            className="mb-2 max-h-[38vh] w-full rounded-xl bg-black"
            onError={() => setError('This browser cannot play the clip. Try an MP4 with H.264 video.')} />
          <p className="mb-4 truncate text-sm">{clip.name}</p>
        </>
      )}
      <label className="file-zone" onDragOver={event => event.preventDefault()}
        onDrop={event => { event.preventDefault(); chooseFile(event.dataTransfer.files[0]) }}>
        <Video size={30} strokeWidth={1.6} aria-hidden="true" />
        <strong>{clip ? 'Choose another video' : 'Drop a video or browse files'}</strong>
        <span className="text-sm">MP4, WebM or MOV · up to 250 MB</span>
        <input type="file" disabled={busy} accept={allowedTypes.join(',')} className="sr-only"
          onChange={event => { chooseFile(event.target.files[0]); event.target.value = '' }} />
      </label>
      {error && <p role="alert" className="mt-4 text-clay">{error}</p>}
      {cloud ? <Transcription config={cloud} clip={clip} player={player} setBusy={setBusy} /> :
      <p className="mt-5 flex items-center gap-2 text-sm text-leaf">
        <ShieldCheck size={18} aria-hidden="true" /> Your video stays on this device.
      </p>}
    </Dialog>
  )
}
