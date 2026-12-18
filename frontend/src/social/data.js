import recipes from '../../../backend/src/fixtures/samples.json'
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
