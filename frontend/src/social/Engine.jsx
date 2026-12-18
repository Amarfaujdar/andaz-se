import { useState } from 'react'
import { Scene } from '../scenes/Scene'
import { shortTime } from './data'

export default function Engine({ job, linked, seek }) {
  const [time, select] = useState(0)
  const events = job.events || [],
    words = job.transcript?.words || [],
    steps = job.recipe?.steps || []
  const near = (t) => Math.abs(t - time) <= 4
  const evidence = events.filter((e) => near(e.time))
  const weights = job.readings?.filter((r) => near(r.offset) && r.grams != null)
  const running = ['UPLOADING', 'UPLOADED', 'TRANSCRIBING', 'EXTRACTING'].includes(job.status)
  const labels = [
    [
      'Speech',
      words.length
        ? words.length + (job.transcript?.id ? ' segments' : ' words')
        : job.status === 'TRANSCRIBING'
          ? 'Transcribing'
          : 'No words yet',
    ],
    [
      'Frames & gestures',
      job.events
        ? events.length + ' observations'
        : job.status === 'EXTRACTING'
          ? 'Reading captions'
          : 'No observations',
    ],
    ['Recipe', job.recipe ? steps.length + ' steps' : 'No draft'],
    ['Measurements', job.readings?.length || 'No readings'],
  ]
  return (
    <details className="engine" open={running || undefined}>
      <summary>Andaaz Engine · inspect evidence</summary>
      <div className={'network ' + (running ? 'running' : '')}>
        <Scene type="engine" running={running} />
        {labels.map(([title, value]) => (
          <span key={title}>
            {title}
            <b>{value}</b>
          </span>
        ))}
      </div>
      {job.duration > 0 && (
        <>
          <label>
            Inspect {shortTime(time)} · within four seconds
            <input
              type="range"
              min="0"
              max={job.duration}
              step=".1"
              value={time}
              onChange={(e) => select(+e.target.value)}
            />
          </label>
          {linked ? (
            <button className="text-button" onClick={() => seek(time)}>
              Play from here
            </button>
          ) : (
            <p>Load the original to watch this moment.</p>
          )}
          <p>
            Speech ·{' '}
            {words
              .filter((w) => near(w.start))
              .map((w) => w.text)
              .join(' ') || 'None nearby'}
          </p>
          {evidence.map((e, i) => (
            <p key={i}>
              {e.action} · {e.ingredient} · {e.confirmed || e.estimate || 'Quantity unknown'}
            </p>
          ))}
          {weights?.map((r, i) => (
            <p key={i}>
              {r.simulated ? 'Simulated' : 'Scale'} · {r.grams} g at {shortTime(r.offset)}
            </p>
          ))}
          {steps
            .filter((s) => near(s.time))
            .map((s, i) => (
              <p key={i}>Method · {s.text}</p>
            ))}
          <small>Nearby events may be unrelated. Confirm amounts in the recipe editor.</small>
        </>
      )}
    </details>
  )
}
