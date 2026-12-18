import { useEffect, useRef, useState } from 'react'
import { Video, ShieldCheck } from 'lucide-react'
import Dialog from './Dialog'
import Transcription from './Transcription'

const allowedTypes = ['audio/mp4','audio/x-m4a','video/mp4', 'video/webm', 'video/quicktime']
const maxSize = 250 * 1024 * 1024

function Inline({children}) { return <div className="inline-upload">{children}</div> }

export default function VideoPreview({ onClose, cloud, inline, access, initialId, getOriginal }) {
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
      setError('Choose a non-empty M4A, MP4, WebM or MOV file up to 250 MB.')
      return
    }
    if(file.type.startsWith('audio/'))file=new File([file],file.name,{type:'video/mp4'})
    setClip({ name: file.name, file, url: URL.createObjectURL(file) })
  }

  const Frame = inline ? Inline : Dialog
  return (
    <Frame title={cloud ? 'Transcribe a cooking video' : 'Preview a cooking video'}
      subtitle={cloud ? 'AWS · Sydney' : 'Local preview'} onClose={onClose}>
      <p className="mb-5">{cloud ? 'Preview on this device first. Choose a language and confirm to send your clip.' :
        inline ? 'Preview your clip on this device. Connect your kitchen to transcribe it.' : 'Watch a clip on this device. Start the app in AWS mode to request transcription.'}</p>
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
        <strong>{clip ? 'Choose another recording' : 'Drop a video or audio recording, or browse files'}</strong>
        <span className="text-sm">M4A audio, MP4, WebM or MOV · up to 250 MB</span>
        <input type="file" disabled={busy} accept={allowedTypes.join(',')} className="sr-only"
          onChange={event => { chooseFile(event.target.files[0]); event.target.value = '' }} />
      </label>
      {error && <p role="alert" className="mt-4 text-clay">{error}</p>}
      {cloud ? <Transcription config={cloud} clip={clip} player={player} setBusy={setBusy} inline={inline} access={access} initialId={initialId}
        loadOriginal={getOriginal && (async (id, signal) => {
          const blob = await getOriginal('/video/' + id, null, signal)
          if (!signal.aborted) setClip({ name: 'Original recording', url: URL.createObjectURL(blob) })
        })} /> :
      <p className="mt-5 flex items-center gap-2 text-sm text-leaf">
        <ShieldCheck size={18} aria-hidden="true" /> Your video stays on this device.
      </p>}
    </Frame>
  )
}
