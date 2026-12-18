import halwa from '../assets/halwa.webp'
import paratha from '../assets/paratha.webp'
import dal from '../assets/dal.webp'
import kitchen from '../assets/kitchen.webp'

export const covers = [
  dal,
  '/tile6.webp',
  '/tile7.webp',
  halwa,
  paratha,
  '/tile8.webp',
  kitchen,
  '/hero.webp',
]
export const nameList = ['Kamla Nani', 'Meera Rao', 'Arjun Nair', 'Sunita Ji', 'Tara Kapoor', 'Iqbal Ji']
export const faces = nameList.map((_, i) => '/tile' + i + '.webp')
export const creators = nameList.map((name, i) => ({
  id: 'cook-' + i,
  name,
  avatar: faces[i],
  sample: true,
}))
const recipes = [
  [
    'Nani’s Dal Tadka',
    'Punjab',
    '35 min',
    'Comfort food',
    0,
    'Nani always waited for us to sit down before pouring the tadka. That first crackle meant everyone was home.',
    [
      '1 cup toor dal',
      '3 cups water',
      '½ tsp turmeric',
      '2 tbsp ghee',
      '1 tsp cumin',
      '2 garlic cloves',
      '2 dried red chillies',
      'Salt to taste',
    ],
    [
      'Wash the dal. Simmer with water and turmeric until soft.',
      'Whisk the dal, add salt and adjust the consistency with water.',
      'Heat the ghee, add cumin, sliced garlic and chillies. Let the garlic turn gold.',
      'Pour the sizzling tadka over the dal just before serving.',
    ],
  ],
  [
    'Hyderabadi Dum Biryani',
    'Telangana',
    '75 min',
    'Celebrations',
    5,
    'On Eid mornings, my grandfather saved the crispy onions for the youngest person in the room.',
    [
      '2 cups basmati rice',
      '500 g chicken',
      '1 cup yogurt',
      '2 onions',
      '1 tbsp biryani masala',
      '2 tbsp ghee',
      'Mint and saffron',
    ],
    [
      'Marinate the chicken with yogurt and masala in the fridge.',
      'Fry sliced onions in ghee. Parboil the rice separately.',
      'Cook chicken through in a heavy pot, layer with rice, onions, mint and saffron.',
      'Cover and steam until rice is tender and chicken reaches 74°C throughout.',
    ],
  ],
  [
    'Amma’s Masala Dosa',
    'Karnataka',
    '30 min',
    'Breakfast',
    1,
    'The first dosa always went to Amma. She said it was to test the pan, but it was really her favourite.',
    [
      '2 cups dosa batter',
      '3 boiled potatoes',
      '1 onion',
      '1 tsp mustard seeds',
      '2 tbsp oil',
      'Curry leaves and turmeric',
    ],
    [
      'Temper mustard and curry leaves in oil. Add chopped onion and turmeric.',
      'Fold in mashed potatoes and season.',
      'Spread batter thinly on a hot tawa. Drizzle oil around the edges.',
      'When crisp, spoon in the potato mixture and fold.',
    ],
  ],
  [
    'Dadi’s Gajar Ka Halwa',
    'Uttar Pradesh',
    '50 min',
    'Sweets',
    3,
    'Every winter we sat in the sun, grating red carrots together. Nobody measured the cardamom.',
    ['6 carrots', '3 cups whole milk', '2 tbsp ghee', '⅓ cup sugar', 'Cardamom and pistachios'],
    [
      'Grate carrots and soften in ghee.',
      'Add milk. Stir often until most of the liquid evaporates.',
      'Stir in sugar and cardamom. Finish with pistachios.',
    ],
  ],
  [
    'Sunday Aloo Paratha',
    'Punjab',
    '35 min',
    'Breakfast',
    4,
    'A stack wrapped in a cotton cloth, still warm on the train. A little piece of home for every journey.',
    ['2 cups atta', '3 boiled potatoes', '1 tsp cumin', '2 tbsp ghee', 'Coriander, chilli and salt'],
    [
      'Knead atta with water to form soft dough and rest.',
      'Mash potatoes with cumin, herbs, chilli and salt.',
      'Seal filling in dough and roll gently. Cook both sides on a tawa with ghee.',
    ],
  ],
  [
    'Paneer Makhani',
    'Delhi',
    '40 min',
    'Comfort food',
    2,
    'Dad taught me to crush the kasuri methi between my palms before adding it. I still do it his way.',
    [
      '300 g paneer',
      '4 tomatoes',
      '2 tbsp butter',
      '¼ cup cream',
      '1 tsp garam masala',
      'Kasuri methi and salt',
    ],
    [
      'Soften tomatoes with butter and salt. Cool and blend until smooth.',
      'Return to the pan and simmer with garam masala.',
      'Add cubed paneer and cream. Finish with crushed methi.',
    ],
  ],
]
export const samples = recipes.map(
  ([title, region, time, category, index, memory, ingredients, steps], i) => ({
    id: 'sample-' + i,
    title,
    region,
    time,
    category,
    author: creators[index].id,
    memory,
    ingredients,
    steps,
    cover: String(i),
    sample: true,
    count: 0,
    comments: [],
    scope: 'sample',
  }),
)
export const picture = (post) => covers[Number(post?.cover)] || covers[6]
export const season = ['Winter comforts', 'Spring harvest', 'Monsoon favourites', 'Festival sweets'][
  Math.floor(((new Date().getMonth() + 1) % 12) / 3)
]
export const shortTime = (n) => Math.floor(n / 60) + ':' + String(Math.floor(n % 60)).padStart(2, '0')
