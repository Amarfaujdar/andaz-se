import { Link } from 'react-router-dom'
import Sensors from './Sensors'
import RecipeTools from './RecipeTools'
import { useEffect, useRef, useState } from 'react'
import { ArrowRight, LockKeyhole, Trash2 } from 'lucide-react'
import { jobMessage, requestJob, submitVideo } from '../services/jobs'

function timestamp(seconds) {
  return Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0')
}

const states = {
  UPLOADING: 'Waiting for upload or media checks',
  UPLOADED: 'Video verified',
  TRANSCRIBING: 'Transcribing speech',
  EXTRACTING: 'Reading on-screen recipe text',
  COMPLETED: 'Ready',
  FAILED: 'Processing stopped',
  DELETING: 'Deletion incomplete',
}

export default function Transcription({ config, clip, player, setBusy, inline, access, initialId, loadOriginal }) {
  const [token, setToken] = useState(access || (config.accounts && inline ? 'session' : ''))
  useEffect(() => {
    if (inline || !config.accounts) return
    const controller = new AbortController()
    fetch('/api/account', { signal: controller.signal }).then(r => r.json())
      .then(data => setToken(data.family ? 'session' : ''))
      .catch(() => { if (!controller.signal.aborted) setError('Could not check sign-in.') })
    return () => controller.abort()
  }, [config.accounts])
  const [language, setLanguage] = useState(config.language)
  const [error, setError] = useState('')
  const [progress, setProgress] = useState('')
  const [job, setJob] = useState(null)
  const [history, setHistory] = useState(null)
  const [linkedId, setLinkedId] = useState(null)
  const current = useRef(null)
  const feedback = useRef(null)
  const file = clip?.file
  const allowed = file?.type === 'video/mp4' && file.size <= config.maxBytes

  useEffect(() => () => current.current?.abort(), [])
  useEffect(() => {
    if (error || progress || job || history) feedback.current?.scrollIntoView?.({ block: 'nearest' })
  }, [error, !!progress, job?.status, history])
  useEffect(() => {
    if (!clip || clip.file) setLinkedId(null)
    setError('')
  }, [clip?.file])

  useEffect(() => {
    if (!job || !['UPLOADING', 'UPLOADED', 'TRANSCRIBING', 'EXTRACTING'].includes(job.status)) return
    const controller = new AbortController()
    const timer = setTimeout(async () => {
      try {
        const next = await requestJob(token, '/' + job.id, 'GET', undefined, controller.signal)
        if (!controller.signal.aborted) setJob(next)
      } catch (err) {
        if (!controller.signal.aborted) setError(jobMessage(err))
      }
    }, 4000)
    return () => { clearTimeout(timer); controller.abort() }
  }, [job, token])

  async function run(action) {
    const controller = new AbortController()
    current.current = controller
    setError('')
    setProgress('Please wait…')
    setBusy(true)
    try {
      await action(controller.signal)
    } catch (err) {
      if (!controller.signal.aborted) setError(jobMessage(err))
    } finally {
      if (!controller.signal.aborted) {
        setProgress('')
        setBusy(false)
      }
    }
  }

  useEffect(() => {
    if (initialId && token && /^[a-f0-9]{32}$/.test(initialId)) openJob(initialId)
  }, [initialId])

  function upload() {
    run(async signal => {
      setJob(null)
      setHistory(null)
      const next = await submitVideo(token, file, language, setProgress, signal)
      setJob(next)
      setLinkedId(next.id)
    })
  }

  function loadJobs() {
    run(async signal => {
      const data = await requestJob(token, '', 'GET', undefined, signal)
      setJob(null)
      setHistory(data.jobs)
    })
  }

  function openJob(id, action) {
    const suffix = action ? '/' + action : ''
    run(async signal => {
      if(action==='visual')setProgress('Checking visible actions in sampled frames...')
      if(action==='recipe')setProgress('Matching ingredients and steps to your recording...')
      const data = await requestJob(token, '/' + id + suffix,
        suffix ? 'POST' : 'GET', undefined, signal)
      setHistory(null)
      setJob(data)
    })
  }

  function seekTo(seconds) {
    player.current.currentTime = seconds
    player.current.scrollIntoView({ block: 'center' })
    player.current.play().catch(() => setError('Press play on the selected clip.'))
  }

  function remove() {
    if (!window.confirm('Delete this video, its transcript and the job?')) return
    run(async signal => {
      await requestJob(token, '/' + job.id, 'DELETE', undefined, signal)
      setJob(null)
      setHistory(null)
    })
  }

  return (
    <section aria-label="Sydney transcription" className="mt-5 border-t border-line pt-5">
      <fieldset disabled={!!progress} className="space-y-4">
        <label className="block font-semibold text-sm">Spoken language
          <select className="cloud-field" value={language} onChange={event => setLanguage(event.target.value)}>
            <option value="hi-IN">Hindi · हिन्दी</option>
            <option value="en-IN">Indian English</option>
          </select>
        </label>
        {inline ? null : config.accounts ? (token ?
          <form method="post" action="/auth/logout"><button className="text-button">Sign out</button></form> :
          <a className="primary" href="/auth/login">Sign in to your family</a>) :
        <label className="block font-semibold text-sm">
          <LockKeyhole className="inline mr-1" size={15} /> Development access code
          <input type="password" className="cloud-field" value={token} autoComplete="off"
            placeholder="Paste this session’s code" onChange={event => {
              setToken(event.target.value.trim())
              setError('')
              setJob(null)
              setHistory(null)
            }} />
        </label>}
        <p className="text-sm text-muted">
          Uploading sends this MP4 to private S3 in Sydney to transcribe speech or read on-screen recipe text.
          Transcribing speech can incur AWS charges. Only use clips you have permission to share. Limit {config.maxBytes / 1048576} MB and {config.maxSeconds} seconds.
        </p>
        {file && !allowed && <p className="text-clay">This file is for preview only. Select an MP4 within the limit.</p>}
        <div className="flex gap-3 flex-wrap">
          <button className="primary" disabled={!token || !allowed} onClick={upload}>
            Upload &amp; transcribe <ArrowRight size={17} />
          </button>
          <button className="text-button" disabled={!token} onClick={loadJobs}>Recent jobs</button>
        </div>
        {history && (history.length ? history.map(item => (
          <button key={item.id} className="block w-full text-left border-t border-line pt-3" onClick={() => openJob(item.id)}>
            {item.recipeTitle || states[item.status]} · {item.language}
            <span className="block text-muted text-sm">{new Date(item.createdAt).toLocaleString()}</span>
          </button>
        )) : <p>No transcription jobs yet.</p>)}
        {job && <div className="example">
          <h3 aria-live="polite">{states[job.status]} · {job.language}</h3>
          {inline && job.status !== 'COMPLETED' && <div className="process" role="status">
            {['UPLOADING','UPLOADED',job.status === 'EXTRACTING' ? 'EXTRACTING' : 'TRANSCRIBING'].map(s =>
              <span key={s} className={s===job.status?'current':''}>{states[s]}</span>)}
          </div>}
          {inline && job.status === 'COMPLETED' && job.recipe?.title &&
            <Link className="primary mt-4" to={'/create?job=' + job.id}>Review sharing options</Link>}
          {job.error && <p className="text-sm">{jobMessage(job.error)}</p>}
          {loadOriginal && job.status === 'COMPLETED' && linkedId !== job.id &&
            <button className="text-button" onClick={()=>run(async signal=>{
              setProgress('Opening the original recording...')
              await loadOriginal(job.id,signal)
              if(!signal.aborted)setLinkedId(job.id)
            })}>Load original video</button>}
          {job.transcript && (job.transcript.text || !job.recipe) && <>
            <p className="my-3" lang={job.language}>{job.transcript.text || 'No speech detected.'}</p>
            {job.transcript.words?.length > 0 && <div className="flex flex-wrap gap-2 max-h-48 overflow-y-auto">
              {job.transcript.words.map((word, index) => (
                <button key={index} disabled={linkedId !== job.id} className="word"
                  onClick={() => seekTo(word.start)}>
                  {timestamp(word.start)} · {word.text}
                </button>
              ))}
            </div>}
          </>}
          {job.recipe && <div className="mt-4 border-t border-line pt-4 space-y-3">
            <div>
              <h4 className="font-semibold text-base">{job.recipe.title}</h4>
              <p className="text-sm text-muted">{job.recipe.source}</p>
            </div>
            {job.recipe.ingredients?.length > 0 && <div>
              <h5 className="font-semibold text-sm mb-2">Ingredients</h5>
              <ul className="space-y-1.5 text-sm">
                {job.recipe.ingredients.map((item, index) => (
                  <li key={index} className="flex items-start gap-2">
                    <button disabled={linkedId !== job.id} className="word shrink-0"
                      onClick={() => seekTo(item.time)}>
                      {timestamp(item.time)}
                    </button>
                    <label><input type="checkbox" className="mr-2" />{item.text}</label>
                  </li>
                ))}
              </ul>
            </div>}
            {job.recipe.steps?.length > 0 && <div>
              <h5 className="font-semibold text-sm mb-2">Method</h5>
              <ol className="space-y-2 text-sm">
                {job.recipe.steps.map((step, index) => (
                  <li key={index} className="flex items-start gap-2">
                    <button disabled={linkedId !== job.id} className="word shrink-0"
                      onClick={() => seekTo(step.time)}>
                      {timestamp(step.time)}
                    </button>
                    <span>{index + 1}. {step.text}</span>
                  </li>
                ))}
              </ol>
            </div>}
            {job.recipe.note && <p className="text-sm text-muted">{job.recipe.note}</p>}
          </div>}
          {(job.transcript?.words?.length > 0 || job.recipe?.ingredients?.length > 0 || job.recipe?.steps?.length > 0) &&
            linkedId !== job.id && <p className="text-sm mt-3">Select the original file and submit with the same language to link playback.</p>}
          {job.status === 'COMPLETED' && !job.recipe && job.transcript?.words?.length > 0 && (
            <div className="mt-4 space-y-2">
              <p className="text-sm text-muted">Send the transcript to Amazon Bedrock in Sydney to select ingredients and steps. AWS charges may apply.</p>
              <button className="primary" onClick={() => openJob(job.id, 'recipe')}>Draft recipe with Nova Lite</button>
            </div>
          )}
          {job.status === 'COMPLETED' && <Sensors key={'sensor' + job.id} job={job} token={token}
            run={run} setJob={setJob} seek={linkedId === job.id ? seekTo : null} />}
          {job.status === 'COMPLETED' && <RecipeTools key={job.id} job={job} token={token} run={run}
            setJob={setJob} seek={linkedId === job.id ? seekTo : null} visual={() => openJob(job.id, 'visual')} />}
          <div className="flex flex-wrap gap-4 mt-2">
            {job.canRetry && <button className="text-button" onClick={() => openJob(job.id, 'retry')}>Retry</button>}
            {job.status === 'COMPLETED' && !job.recipe &&
              <button className="text-button" onClick={() => openJob(job.id, 'captions')}>Read on-screen recipe</button>}
            <button className="text-button" onClick={() => openJob(job.id)}>Refresh</button>
            {!['TRANSCRIBING', 'EXTRACTING', 'UPLOADED'].includes(job.status) &&
              <button className="text-button" onClick={remove}><Trash2 size={16} /> Delete</button>}
          </div>
        </div>}
      </fieldset>
      <div ref={feedback} className="scroll-mb-5">
        {progress && <p role="status" className="mt-3 text-leaf">{progress}</p>}
        {error && <p role="alert" className="mt-3 text-clay">{error}</p>}
      </div>
    </section>
  )
}
