const gestures = [
  [/(?:ek )?(?:chutki|pinch|चुटकी)/i, 'chutki-pinch', 'Take a small pinch between your fingertips.'],
  [
    /(?:ek )?(?:mutthi|handful|मुट्ठी)/i,
    'mutthi-handful',
    'Use a loose handful. The amount depends on your hand and ingredient.',
  ],
  [
    /(?:ek )?(?:katori|कटोरी)/i,
    'katori-measure',
    'Use the same small bowl throughout the recipe to keep proportions consistent.',
  ],
  [
    /thoda sa|थोड़ा सा|a little/i,
    'thoda-sa-spoon',
    'Start with a little and adjust gradually using the family cue.',
  ],
  [/andaaz se|अंदाज़ से/i, 'tip-index', 'Follow the texture or flavour described by the cook.'],
  [/dheemi aanch|धीमी आंच|low heat/i, 'simmering-idle', 'Keep the heat gentle.'],
  [/tez aanch|तेज आंच|high heat/i, 'tip-index', 'Use high heat and watch the pan closely.'],
  [/drizzle|धार/i, 'drizzle-pour', 'Pour slowly in a thin stream.'],
]
const ingredients = [
  [/carrot|gajar|गाजर/i, 'carrot'],
  [/ghee|घी/i, 'ghee'],
  [/cardamom|elaichi|इलायची/i, 'elaichi'],
  [/saffron|kesar|केसर/i, 'kesar'],
  [/turmeric|haldi|हल्दी/i, 'haldi'],
  [/cumin|jeera|जीरा/i, 'jeera'],
  [/garlic|लहसुन/i, 'lahsun'],
  [/ginger|अदरक/i, 'adrak'],
  [/cinnamon|दालचीनी/i, 'cinnamon'],
  [/curry leaves/i, 'kari-patta'],
  [/lemon|नींबू/i, 'nimbu'],
]
export function technique(line) {
  const cues = gestures.flatMap(([re, pose, hint]) => {
    const text = line.match(re)?.[0]
    if (!text) return []
    if (pose === 'thoda-sa-spoon' && /ghee|घी/i.test(line)) pose = 'thoda-sa-ghee'
    return [{ text, pose, hint }]
  })
  const pose =
    cues[0]?.pose ||
    [
      [/serve|finish with|परोस/i, 'serving'],
      [/stir|mix|चलाएं|मिलाएं/i, 'stirring'],
      [/simmer|boil/i, 'simmering-idle'],
      [/chop|dice/i, 'chopping'],
      [/crush/i, 'crushing'],
      [/roll/i, 'rolling-roti'],
      [/pour/i, 'drizzle-pour'],
      [/ghee|घी/i, 'thoda-sa-ghee'],
    ].find(([re]) => re.test(line))?.[1] ||
    'presenting'
  const assets = ingredients.filter(([re]) => re.test(line)).map(([, name]) => 'spices/' + name)
  if (/kadh?ai|कड़ाही/i.test(line)) assets.push('kitchenware/kadhai')
  if (/tawa|तवा/i.test(line)) assets.push('kitchenware/tawa')
  return { pose, cues, assets }
}
