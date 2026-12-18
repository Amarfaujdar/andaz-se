export interface RecipeIngredient { name: string; cue: string }
export interface RecipeStep {
  stepNumber: number
  title: string
  startTimeSec: number
  endTimeSec: number
  action: string
  heat: 'low' | 'medium' | 'high' | 'off'
  ingredients: RecipeIngredient[]
  kitchenware: string[]
  dadiTip: string
  source: 'vision' | 'transcript' | 'manual'
}
export interface Recipe {
  recipeId: string
  title: string
  visibility: 'family' | 'public'
  totalDurationSec: number
  dishKey: string
  steps: RecipeStep[]
}
