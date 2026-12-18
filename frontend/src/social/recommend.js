// Content-based ranking, computed on the device. Rare shared ingredients carry more weight.
export function recommend(posts, saved, following) {
  const frequency = new Map()
  const dishes = posts.map((post) => {
    const words = [post.title, post.region, post.category, ...post.ingredients].join(' ').toLowerCase()
    const tokens = new Set(words.match(/[\p{L}\p{M}]{3,}/gu) || [])
    for (const token of tokens) frequency.set(token, (frequency.get(token) || 0) + 1)
    return { post, tokens }
  })
  const taste = new Map()
  for (const { post, tokens } of dishes) {
    const weight =
      Number(post.liked || false) + 2 * saved.includes(post.id) + following.includes(post.author)
    if (!weight) continue
    for (const token of tokens) taste.set(token, (taste.get(token) || 0) + weight)
  }
  for (const dish of dishes) {
    let overlap = 0
    for (const token of dish.tokens)
      overlap += (taste.get(token) || 0) * Math.log((1 + posts.length) / frequency.get(token))
    const { post } = dish
    dish.score =
      overlap / Math.sqrt(1 + dish.tokens.size) +
      4 * following.includes(post.author) +
      Number(!post.sample)
  }
  return dishes.sort((a, b) => b.score - a.score).map((d) => d.post)
}
