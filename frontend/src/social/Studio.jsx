import { useState, useEffect } from 'react'
import { useNavigate, useSearchParams, Link } from 'react-router-dom'
import { Lock, Sparkles, BookOpen } from 'lucide-react'
import VideoPreview from '../components/VideoPreview'
import { useKitchen } from './state'
import { Login } from './Account'
import { Head, Empty } from './ui'
import { covers, season } from './data'
import { requestJob } from '../services/jobs'

export function Studio() {
  const { health, token, signed, api } = useKitchen()
  const [params] = useSearchParams()
  const config = health.result
  const id = params.get('job')
  return (
    <div className="page">
      <Head sprite="hello" tag="Family upload" title="Dadi ki recipe, hamesha ke liye.">
        <Link className="secondary" to="/create">
          Write by hand
        </Link>
      </Head>
      <div className="studio-layout">
        <div className="paper stack">
          <div className="row">
            <Lock size={17} /> Private to your family
          </div>
          {params.get('tool') === 'scale' && (
            <p>
              Open Recent jobs and choose a completed recording. Expand Kitchen sensors to pair your
              scale or simulate a reading.
            </p>
          )}
          {!config ? (
            <p role="status">Checking services…</p>
          ) : (
            <VideoPreview
              inline
              getOriginal={api}
              cloud={signed && config.mode === 'aws' ? config : null}
              access={token}
              initialId={id}
            />
          )}
          {config?.mode === 'aws' && !signed && <Login />}
        </div>
        <div className="stack studio-aside">
          <img src={covers[6]} alt="A family cooking together" />
          <h2>Keep the little details.</h2>
          <p>
            Choose a clip with a clear voice or readable captions. Ask the cook to show you what “just a
            pinch” looks like.
          </p>
          <div className="row">
            <Sparkles />
            Review the draft
          </div>
          <p>
            Transcribe handles speech. Nova Lite can turn timed words into steps and inspect selected
            frames when you ask. Confirm uncertain amounts in the editor.
          </p>
          <div className="row">
            <BookOpen />
            Keep it in the family
          </div>
          <p>Sharing is optional. Model and transcription requests may incur AWS charges.</p>
        </div>
      </div>
    </div>
  )
}
export function Create() {
  const { signed, posts, token, production, pending, send } = useKitchen()
  const [params] = useSearchParams(),
    navigate = useNavigate()
  const parent = posts.find((p) => p.id === params.get('parent'))
  const jobId = params.get('job')
  const [job, set] = useState(null),
    [error, fail] = useState('')
  const [cover, choose] = useState(parent?.cover || '6')
  const [publish, share] = useState(false)
  const [art, setArt] = useState(null)
  const kitchen = useKitchen()
  useEffect(() => {
    if (!signed) return
    let active = true
    kitchen
      .api('/art-provider', {})
      .then((result) => {
        if (active) setArt(result)
      })
      .catch(() => {
        if (active) setArt({ enabled: false })
      })
    return () => {
      active = false
    }
  }, [signed, kitchen.api])
  useEffect(() => {
    if (!jobId || !signed) return
    const c = new AbortController()
    requestJob(production ? 'session' : token, '/' + jobId, 'GET', undefined, c.signal)
      .then((j) => {
        if (!j.recipe?.title) fail('Finish reviewing this recipe first.')
        else set(j)
      })
      .catch(() => {
        if (!c.signal.aborted) fail('Could not open this recipe.')
      })
    return () => c.abort()
  }, [jobId, signed, token])
  const kind = params.get('kind')
  function submit(e) {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    const b = Object.fromEntries(form.entries())
    send(
      '/post',
      {
        ...b,
        cover,
        parent: parent?.id,
        kind,
        job: jobId,
        scope: publish ? 'public' : 'family',
        consent: form.has('consent'),
        illustrate: form.has('illustrate'),
        media: form.has('media'),
        mediaConsent: form.has('media'),
        ingredients: b.ingredients?.split('\n'),
        steps: b.steps?.split('\n'),
      },
      (r) => {
        if (form.has('illustrate') && !r.queued)
          kitchen.say('Recipe saved. Illustrations were not queued. Open the story to review options.')
        navigate((form.has('illustrate') ? '/visual/' : '/recipe/') + r.id)
      },
    )
  }
  return (
    <div className="page">
      <Head
        tag="Your family kitchen"
        title={
          jobId
            ? 'Share a recipe'
            : kind === 'recreation'
              ? 'I cooked this'
              : parent
                ? 'Recipe remix'
                : 'Write a recipe'
        }
      />
      {!signed ? (
        <div className="paper stack">
          <Login />
        </div>
      ) : error ? (
        <Empty title={error} />
      ) : jobId && !job ? (
        <p>Opening recipe…</p>
      ) : (
        <form className="split" onSubmit={submit}>
          <div className="stack">
            <img
              className="cover"
              src={covers[Number(cover)] || covers[6]}
              alt="Illustrative recipe cover"
            />
            <label>Choose an illustrative cover</label>
            <div className="swatches">
              {covers.map((pic, i) => (
                <button
                  type="button"
                  aria-label={'Cover ' + (i + 1)}
                  aria-pressed={cover === String(i)}
                  key={pic}
                  onClick={() => choose(String(i))}
                >
                  <img src={pic} alt="" />
                </button>
              ))}
            </div>
            {parent && (
              <p>
                Original recipe · {parent.title} <Link to={'/recipe/' + parent.id}>↗</Link>
              </p>
            )}
            {job && (
              <>
                <h2>{job.recipe.title}</h2>
                <p>{job.recipe.ingredients.map((s) => s.text).join(' · ')}</p>
                <ol className="instructions">
                  {job.recipe.steps.map((s, i) => (
                    <li key={i}>{s.text}</li>
                  ))}
                </ol>
                <Link className="text-button" to={'/studio?job=' + job.id}>
                  Edit in Studio
                </Link>
              </>
            )}
          </div>
          <div className="stack paper">
            {!job && (
              <>
                <label>
                  Recipe name
                  <input
                    required
                    name="title"
                    maxLength={100}
                    className="cloud-field"
                    defaultValue={parent?.title}
                  />
                </label>
                <label>
                  Ingredients · one per line
                  <textarea
                    className="cloud-field"
                    name="ingredients"
                    rows="4"
                    defaultValue={parent?.ingredients.join('\n')}
                  />
                </label>
                <label>
                  Method · one step per line
                  <textarea
                    className="cloud-field"
                    required
                    name="steps"
                    rows="5"
                    defaultValue={parent?.steps.join('\n')}
                  />
                </label>
              </>
            )}
            <label>
              Memory
              <textarea
                className="cloud-field"
                name="memory"
                placeholder="Who taught you this dish?"
                maxLength={900}
              />
            </label>
            <label>
              Region
              <input
                className="cloud-field"
                name="region"
                defaultValue={parent?.region || params.get('region') || ''}
                maxLength={60}
              />
            </label>
            <label className="check">
              <input
                type="checkbox"
                name="challenge"
                value={season}
                defaultChecked={params.has('challenge')}
              />
              Join {season} {publish ? '' : 'in your circle'}
            </label>
            <div className="tabs" aria-label="Recipe audience">
              <button type="button" aria-pressed={!publish} onClick={() => share(false)}>
                Family only
              </button>
              <button
                type="button"
                aria-pressed={publish}
                disabled={parent?.scope === 'family'}
                onClick={() => share(true)}
              >
                Community
              </button>
            </div>
            {publish && (
              <label className="check">
                <input type="checkbox" name="consent" required />I have permission to share this recipe
                and memory with all signed-in cooks.
              </label>
            )}
            {job && (
              <label className="check">
                <input type="checkbox" name="media" />
                Include original video and voice. Everyone recorded has agreed to this audience.
              </label>
            )}
            <label className="check">
              <input type="checkbox" name="illustrate" disabled={!art?.enabled} />
              Create a Visual Cooking Story on save. Allow recipe text to be processed by Nova Lite and
              scene descriptions and a supplied Dadi sprite by OpenAI. Paid generation, up to 12 steps,
              one illustration per step. Longer recipes require individual requests.
            </label>
            <small>
              Leave community publishing off to review in your family circle first.{' '}
              {art?.enabled
                ? 'Image provider · ' + art.model
                : 'New illustration generation is unavailable until the image provider is configured.'}
            </small>
            {job && !job.recipe.steps.length && <p>Add a method in Studio before sharing.</p>}
            <button className="primary" disabled={pending || (!!job && !job.recipe.steps.length)}>
              {!publish && <Lock size={17} />}
              {pending ? 'Saving…' : publish ? 'Publish recipe' : 'Save to family circle'}
            </button>
          </div>
        </form>
      )}
    </div>
  )
}
