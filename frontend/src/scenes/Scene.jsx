import { lazy, Suspense, useState, Component, useEffect, useRef } from 'react'
import { useReducedMotion } from 'motion/react'
const WebGL = lazy(() => import('./World'))
class Guard extends Component {
  state = { error: false }
  static getDerivedStateFromError() {
    return { error: true }
  }
  render() {
    return this.state.error ? this.props.fallback : this.props.children
  }
}
export function Scene(props) {
  const [ready, set] = useState(false)
  const reduced = useReducedMotion()
  const element = useRef()
  const [visible, show] = useState(false)
  useEffect(() => {
    if (!window.IntersectionObserver) {
      show(true)
      return
    }
    const observer = new IntersectionObserver((entries) => show(entries[0].isIntersecting), {
      rootMargin: '100px',
    })
    observer.observe(element.current)
    return () => observer.disconnect()
  }, [])
  useEffect(() => {
    if (reduced || navigator.connection?.saveData || navigator.hardwareConcurrency <= 2) return
    const test = document.createElement('canvas').getContext('webgl2')
    if (test) {
      test.getExtension('WEBGL_lose_context')?.loseContext()
      set(true)
    }
  }, [reduced])
  const fallback =
    props.type === 'kitchen' ? null : <div className="flat">Use the list below for a 2D view.</div>
  return (
    <div ref={element} style={{ width: '100%', height: '100%' }}>
      {visible && ready && !reduced ? (
        <Guard fallback={fallback}>
          <Suspense fallback={fallback}>
            <WebGL {...props} />
          </Suspense>
        </Guard>
      ) : (
        fallback
      )}
    </div>
  )
}
