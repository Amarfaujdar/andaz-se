import { createHash } from 'node:crypto'
import { Post } from '../models/Community.js'
import { matches } from './accounts.js'
import halwa from '../fixtures/gajarHalwaResponse.json' with {type:'json'}
import samples from '../fixtures/samples.json' with {type:'json'}

export const ownerKey = (bucket, {family,sub}) => createHash('sha256')
  .update(JSON.stringify([bucket,family,sub])).digest('hex').slice(0,32)

export async function cooking(config, path, method='GET', body) {
  const response = await fetch(config.workerUrl+'/internal/'+path, {
    method, redirect:'error', signal:AbortSignal.timeout(4000),
    headers:{Authorization:'Bearer '+config.workerToken,'Content-Type':'application/json'},
    body:body && JSON.stringify(body),
  })
  if (!response.ok) throw Object.assign(Error('Cooking service unavailable'), {status:response.status})
  return response.json()
}

const safeText = text => String(text).replace(/(?:\S*:\/\/|www\.|[a-z]:\\|\.?\.?\/[a-z_])\S*|\S+\.(?:png|jpe?g|webp|svg|gif)\b/gi,'').trim().slice(0,600) || 'Recipe'
const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'') || 'recipe'
const actions = ['grate','chop','crush','pound','saute','sauté','stir','simmer','roll','flip','taste','serve']
const tools = ['kadhai','karchi','tawa','handi','patila','thali','chimta','channi','degchi']
function ingredient(line) {
  const text = safeText(line)
  const cue = text.match(/^(?:thoda sa|ek (?:chutki|mutthi|katori)|drizzle|pinch|[\d¼½¾⅓⅔./]+(?:\s*(?:cups?|tsp|tbsp|katori|kg|g|ml))?)\s+/i)?.[0] || ''
  return {name:text.slice(cue.length),cue:cue.trim()}
}

export function normalize(post) {
  const {title, steps, times=[], duration=0, ingredients=[], source='manual'} = post
  const total = Math.ceil(Math.max(duration, ...times.filter(Number.isFinite),0))
  let previous = 0
  const starts = steps.map((_,i) => previous = Math.max(previous, Math.floor(times[i] ?? i*total/steps.length)))
  const lines = ingredients.map(ingredient)
  return {
    recipeId:post.id, title:safeText(title), visibility:post.scope, totalDurationSec:total,
    dishKey:slug(safeText(title)).slice(0,150),
    steps:steps.map((raw,i) => {
      const text = safeText(raw), lower = text.toLowerCase()
      const action = actions.find(a => new RegExp('\\b'+a+'(?![a-z])').test(lower)) || 'prepare'
      const heat = lower.match(/\b(low|medium|high)(?: heat| flame)\b/)?.[1] || 'off'
      return {stepNumber:i+1,title:text.split(/[.!?]/)[0].slice(0,80) || 'Step '+(i+1),
        startTimeSec:starts[i],endTimeSec:starts[i+1] ?? total,action,heat,
        ingredients:lines.filter(({name})=> lower.includes(name.toLowerCase().replace(/s$/,'')) ||
          (i===0 && !steps.some(s=>s.toLowerCase().includes(name.toLowerCase().replace(/s$/,''))))),
        kitchenware:tools.filter(k=>lower.includes(k)),dadiTip:text,source}
    }),
  }
}

export function sampleRecipe(id) {
  if (id === halwa.recipeId || id === 'sample-3') return halwa
  if (!/^sample-[0-5]$/.test(id)) return null
  const [title,,time,,,,ingredients,steps] = samples[Number(id.at(-1))]
  return normalize({id,title,scope:'public',duration:parseInt(time)*60,ingredients,steps})
}

async function lookup(config, account, id) {
  const sample = sampleRecipe(id)
  if (sample) return sample
  if (!account || !/^[a-f0-9-]{32,36}$/.test(id)) return null
  const post = await Post.findOne({_id:id,bucket:config.bucket,$or:[{family:account.family},{scope:'public'}]})
  if (!post?.steps.length) return null
  if (!post.structured) return normalize(post)
  const recipe = await cooking(config,'recipes/'+id)
  return {...recipe,visibility:post.scope}
}

export function recipeRoutes(app,config,auth) {
  const identity = req => auth ? auth.identity(req) : config.mode==='aws' &&
    matches(req.get('authorization'),'Bearer '+config.accessToken) ? {family:config.family,sub:'dev'} : null
  app.get('/api/recipes/:id',async (req,res)=>{
    res.set('Cache-Control','private, no-store')
    const recipe = sampleRecipe(req.params.id) || await lookup(config,await identity(req),req.params.id)
    if (!recipe) return res.sendStatus(404)
    res.json(recipe)
  })
  app.post('/api/recipes/:id/echo',async (req,res,next)=>{
    if (config.production && req.get('origin')!==config.origin) return res.sendStatus(403)
    next()
  }, async (req,res)=>{
    const account = await identity(req)
    if (!account) return res.sendStatus(401)
    const recipe = await lookup(config,account,req.params.id)
    if (!recipe) return res.sendStatus(404)
    const {action,currentStep,version} = req.body || {}
    if (!['read','move','start','stop'].includes(action)) return res.sendStatus(400)
    try {
      const state = await cooking(config,'echo','POST',{owner:ownerKey(config.bucket,account),
        action,currentStep,version,recipeId:recipe.recipeId,stepCount:recipe.steps.length})
      res.set('Cache-Control','no-store').json(state.recipeId===recipe.recipeId ? state : {})
    } catch (err) { res.sendStatus(err.status===409 ? 409 : err.status===422 ? 400 : 503) }
  })
}

export async function echoVoice(config,account,{intent,step,request}) {
  if (!config.recipeTable || !request || typeof request!=='string') return
  const owner=ownerKey(config.bucket,account)
  let state=await cooking(config,'echo','POST',{owner,action:'read'})
  if (!state.recipeId) return
  const recipe=await lookup(config,account,state.recipeId)
  if (!recipe) return {story:'This recipe is no longer available.'}
  const action = new Map([['JumpStepIntent','move'],['AMAZON.NextIntent','next'],
    ['AMAZON.PreviousIntent','previous'],['AMAZON.StartOverIntent','reset']]).get(intent)
  if (action==='move' && (!/^[1-9]\d*$/.test(step) || Number(step)>recipe.steps.length))
    return {story:'Choose a step from 1 to '+recipe.steps.length+'.'}
  if (action) state=await cooking(config,'echo','POST',{...state,owner,action,requestId:request,
    currentStep:action==='move'?Number(step):state.currentStep})
  const line=recipe.steps[state.currentStep-1]
  if (!line) return {story:'Please send the recipe again.'}
  return {story:intent==='IngredientsIntent' ?
    [...new Set(recipe.steps.flatMap(s=>s.ingredients.map(i=>i.cue+' '+i.name)))].join('. ').slice(0,5900) || 'No ingredients listed.' :
    recipe.title+'. Step '+state.currentStep+' of '+recipe.steps.length+'. '+line.dadiTip}
}
