import { useState } from 'react'
import { ArrowUpRight, Bookmark, Clock3 } from 'lucide-react'
import VoiceGuide from './VoiceGuide'
import Dialog from './Dialog'
import halwa from '../assets/halwa.webp'
import paratha from '../assets/paratha.webp'
import dal from '../assets/dal.webp'

// These written examples are independent of the video selected in the browser.
const samples = [
  {
    id: 'halwa', title: 'Dadi’s Gajar Ka Halwa', image: halwa, time: '50 min',
    ingredients: 'Grated carrots, full-fat milk, ghee, sugar, cardamom and chopped nuts.',
    steps: [
      'Soften the grated carrots in a little ghee over medium heat.',
      'Add enough milk to cover the carrots. Simmer gently, stirring and scraping the sides often.',
      'Once the milk has almost disappeared, add sugar to taste and ground cardamom. Cook until glossy, then scatter the nuts on top.',
    ],
    cue: 'Drag a spoon along the bottom. The path should stay clear for a moment before the halwa settles back.',
  },
  {
    id: 'paratha', title: 'Maa’s Aloo Paratha', image: paratha, time: '35 min',
    ingredients: 'Whole wheat flour, water, boiled potatoes, cumin, coriander, chilli, salt and ghee.',
    steps: [
      'Knead the flour with water and a pinch of salt to make a soft dough. Cover it while you make the filling.',
      'Mash the potatoes with cumin, chopped coriander, chilli and salt. Wrap a spoonful in a small round of dough and pinch the edges shut.',
      'Roll gently into a flat disc. Cook on a hot tawa, turning and brushing with ghee until both sides are golden and the dough is cooked through.',
    ],
    cue: 'Watch for small bubbles on top and light brown spots underneath before the first flip.',
  },
  {
    id: 'dal', title: 'Nani’s Dal Tadka', image: dal, time: '40 min',
    ingredients: 'Toor dal, water, turmeric, salt, ghee, cumin seeds, dried red chillies and fresh coriander.',
    steps: [
      'Rinse the dal. Cover generously with water, add turmeric and simmer until soft, adding water if needed.',
      'Whisk lightly, salt to taste and loosen with a little hot water.',
      'Heat ghee gently in a small pan. Add cumin and dried chilli. Once the seeds sizzle, pour the tadka over the dal and finish with coriander.',
    ],
    cue: 'The dal is ready to whisk when the lentils collapse under the back of a spoon.',
  },
]

function loadSaved() {
  try {
    const saved = JSON.parse(localStorage.getItem('andaaz.samples'))
    return Array.isArray(saved) ? saved : []
  } catch {
    return []
  }
}

export default function Cookbook() {
  const [recipe, setRecipe] = useState(null)
  const [saved, setSaved] = useState(loadSaved)
  const [savedOnly, setSavedOnly] = useState(false)
  const [temporary, setTemporary] = useState(false)
  const shown = savedOnly ? samples.filter(item => saved.includes(item.id)) : samples

  function toggleSave(id) {
    const updated = saved.includes(id) ? saved.filter(item => item !== id) : [...saved, id]
    setSaved(updated)
    try {
      localStorage.setItem('andaaz.samples', JSON.stringify(updated))
    } catch {
      setTemporary(true)
    }
  }

  return (
    <section id="recipes" className="cookbook" aria-labelledby="cookbook-title">
      <div className="flex items-center justify-between gap-3 mb-6">
        <h2 id="cookbook-title" className="flex items-center gap-3">
          {savedOnly ? 'Saved recipes' : 'Family favourites'}
          <svg viewBox="0 0 38 35" className="doodle-heart" aria-hidden="true">
            <path d="M17 32C16 24-4 9 6 5c7-3 12 10 12 10S23-2 32 3c12 8-12 25-15 29Z" />
          </svg>
        </h2>
        <button className="text-button" aria-pressed={savedOnly} onClick={() => setSavedOnly(!savedOnly)}>
          <Bookmark size={17} fill={savedOnly ? 'currentColor' : 'none'} aria-hidden="true" />
          {savedOnly ? 'Show all' : `Saved (${saved.length})`}
        </button>
      </div>
      {temporary && <p role="status">Browser storage is unavailable. Bookmarks will reset on reload.</p>}
      {!shown.length && <p className="py-8">Use the bookmark on a sample recipe to save it on this device.</p>}
      <div className="grid gap-7 md:grid-cols-3">
        {shown.map(item => {
          const bookmarked = saved.includes(item.id)
          return <article key={item.id} className="relative">
            <button className="recipe-link group w-full text-left" onClick={() => setRecipe(item)}>
              <span className="block overflow-hidden rounded-[18px]">
                <img src={item.image} alt="" width="880" height="587"
                  className="w-full aspect-[1.66] object-cover transition-transform duration-500 group-hover:scale-105" />
              </span>
              <span className="mt-4 flex items-center justify-between gap-2 font-serif text-xl font-semibold">
                {item.title}<ArrowUpRight size={19} aria-hidden="true" />
              </span>
              <span className="mt-2 flex items-center gap-2 text-sm text-muted">
                <Clock3 size={15} aria-hidden="true" /> {item.time} · Sample recipe
              </span>
            </button>
            <button className="bookmark" aria-pressed={bookmarked}
              aria-label={`Bookmark ${item.title}`} onClick={() => toggleSave(item.id)}>
              <Bookmark size={19} fill={bookmarked ? 'currentColor' : 'none'} />
            </button>
          </article>
        })}
      </div>
      {recipe && (
        <Dialog title={recipe.title} subtitle={`Sample recipe · ${recipe.time}`} onClose={() => setRecipe(null)}>
          <img src={recipe.image} alt="" className="w-full rounded-xl object-cover aspect-[2.8]" />
          <h3 className="mt-5 mb-2 text-xl">Ingredients</h3>
          <p>{recipe.ingredients}</p>
          <h3 className="mt-5 mb-2 text-xl">Method</h3>
          <ol className="list-decimal pl-5 space-y-2">{recipe.steps.map(step => <li key={step}>{step}</li>)}</ol>
          <p className="example mt-5"><strong>What to look for</strong><br />{recipe.cue}</p>
          <VoiceGuide sample={recipe} />
        </Dialog>
      )}
    </section>
  )
}
