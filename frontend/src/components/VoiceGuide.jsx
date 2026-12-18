import { useEffect, useState } from 'react'
import { guide } from '../services/voice'
import { requestJob } from '../services/jobs'

export default function VoiceGuide({ token, id, run, sample, index, onStep }) {
  const [speaking,indicate]=useState(false)
  const [reply, setReply] = useState(null)
  useEffect(() => () => window.speechSynthesis?.cancel(), [])
  function send(intent) {
    const query = new URLSearchParams({ id, intent, step: String(reply?.sessionAttributes?.step ?? 0) })
    if (sample) {
      window.speechSynthesis?.cancel()
      const next = guide({ ...sample, ingredients: [sample.ingredients] }, intent, index ?? reply?.sessionAttributes?.step)
      setReply(next)
      if (next.sessionAttributes.step != null) onStep?.(next.sessionAttributes.step)
      return
    }
    run(async signal => {
      window.speechSynthesis?.cancel()
      setReply(await requestJob(token, '/voice?' + query, 'GET', undefined, signal))
    })
  }
  const text = reply?.response.outputSpeech.text
  function speak() {
    const voice = window.speechSynthesis.getVoices().find(v => v.localService && v.lang.startsWith(/[\u0900-\u097f]/.test(text) ? 'hi' : 'en'))
    if (!voice) return window.alert('No matching offline voice is installed on this device.')
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.voice = voice
    utterance.onstart=()=>indicate(true)
    utterance.onend=utterance.onerror=()=>indicate(false)
    window.speechSynthesis.cancel()
    window.speechSynthesis.speak(utterance)
  }
  return <details className="text-sm space-y-3 mt-5 border-t border-line pt-4" onToggle={e => { if (!e.currentTarget.open) window.speechSynthesis?.cancel() }}>
    <summary className="cursor-pointer font-semibold">Alexa preview</summary>
    <p className="text-muted">Try the skill commands on this recipe. The preview uses your browser without connecting to an Echo.</p>
    <p aria-live="polite" className={speaking?'speaking':''}>{text}</p>
    <div className="flex gap-3 flex-wrap">
      {['StartOver', 'Ingredients', 'Previous', 'Repeat', 'Next'].map(name =>
        <button key={name} className="text-button" onClick={() => send((name === 'Ingredients' ? '' : 'AMAZON.') + name + 'Intent')}>
          {name === 'StartOver' ? 'Start over' : name}
        </button>)}
      {text && window.speechSynthesis && <button className="text-button" onClick={speak}>Read aloud</button>}
    </div>
  </details>
}
