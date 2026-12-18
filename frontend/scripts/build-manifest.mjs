import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../public/sprites/', import.meta.url))
const file = path.join(root, 'overrides.json')
const overrides = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {}
const manifest = {
  version: 1, theme: { background: '#FAF3E6', rendering: 'pixelated' },
  defaults: { fps: 6, loop: true }, categories: {}, states: overrides.states ?? {
    welcome: { dadi: 'greeting', size: 'hero' },
    'alexa-listening': { dadi: 'listening', ui: 'alexa-dot' },
    'step-waiting': { dadi: 'simmering-idle', ui: 'pot-loader' },
    'recipe-complete': { dadi: 'clapping', size: 'hero' },
  },
}
for (const [name, size] of Object.entries({ dadi:64, dishes:128, kitchenware:64, spices:48, ui:48 })) {
  const dir = path.join(root, name)
  const custom = overrides.categories?.[name] ?? {}
  const sprites = Object.create(null), groups = new Map()
  for (const file of (fs.existsSync(dir) ? fs.readdirSync(dir) : []).sort()) {
    if (!/\.png$/i.test(file) || !fs.statSync(path.join(dir,file)).isFile()) continue
    const key = file.slice(0,-4).trim().toLowerCase().replace(/[\s_-]+/g,'-')
    if (!key || sprites[key]) throw Error('Ambiguous sprite in ' + name + ': ' + file)
    sprites[key] = {file, ...custom.sprites?.[key]}
    const base = key.match(/^(.+)-(\d{2})$/)?.[1]
    if (base) groups.set(base, [...(groups.get(base) || []), key])
  }
  const loops = {...custom.loops}
  for (const [base, frames] of groups) {
    const key = base === 'stir' ? 'stirring' : base === 'loader-pot' ? 'pot-loader' : base
    if (frames.length > 1) loops[key] = { frames: frames.sort(), ...manifest.defaults,
      fps: overrides.fps?.[key] ?? 6, ...loops[key] }
  }
  manifest.categories[name] = {basePath:'/sprites/'+name+'/', frameSize:{width:size,height:size},
    ...custom, sprites, ...(Object.keys(loops).length && {loops})}
}
fs.writeFileSync(path.join(root,'manifest.json'),JSON.stringify(manifest,null,2)+'\n')
console.log('Synced public/sprites/manifest.json')
