import { useState } from 'react'
export default function Portrait({label='Private portrait (optional)',field='photo'}) {
  const [photo, set] = useState('')
  const [error, fail] = useState(false)
  async function resize(e) {
    const file = e.target.files[0]
    set('')
    fail(false)
    if (!file) return
    try {
      const image = await createImageBitmap(file)
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = 160
      const edge = Math.min(image.width, image.height)
      canvas
        .getContext('2d')
        .drawImage(
          image,
          (image.width - edge) / 2,
          (image.height - edge) / 2,
          edge,
          edge,
          0,
          0,
          160,
          160,
        )
      image.close()
      set(canvas.toDataURL('image/jpeg', 0.76))
    } catch {
      fail(true)
    }
  }
  return (
    <label>
      {label}
      <input
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={resize}
        className="cloud-field"
      />
      <input type="hidden" name={field} value={photo} />
      {photo && <img alt="Portrait preview" className="face" src={photo} />}
      {error && <span role="alert">Choose a supported image.</span>}
    </label>
  )
}
