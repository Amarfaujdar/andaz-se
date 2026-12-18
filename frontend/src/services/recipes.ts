import type { Recipe } from '../types/recipe'

export async function getRecipeById(id:string, token?:string, signal?:AbortSignal):Promise<Recipe> {
  const response = await fetch('/api/recipes/'+encodeURIComponent(id), {
    signal, headers: token ? {Authorization:'Bearer '+token} : {},
  })
  if (!response.ok) throw Error('Recipe unavailable. Check your connection or family sign-in.')
  const recipe:Recipe = await response.json()
  if (!recipe.steps?.length) throw Error('This recipe has no cooking steps yet.')
  return recipe
}

export async function syncEcho(id:string, token:string, body:object, signal?:AbortSignal) {
  const response = await fetch('/api/recipes/'+encodeURIComponent(id)+'/echo', {
    method:'POST',signal,headers:{'Content-Type':'application/json',
      ...(token && {Authorization:'Bearer '+token})}, body:JSON.stringify(body),
  })
  if (!response.ok) throw Error(response.status===409 ? 'The step changed. Syncing again.' : 'Echo sync unavailable. Try again.')
  return response.json()
}
