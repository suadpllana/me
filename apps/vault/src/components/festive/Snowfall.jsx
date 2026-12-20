import { useEffect, useRef } from 'react'

// Light snowfall behind the app: a fixed canvas of small drifting flakes. It sits with the ambient backdrop
// (z-index -1), so it never covers content or catches clicks. Flakes are white
// on dark worlds and a soft blue-grey on light ones (Books). With reduced
// motion they are drawn once and stay still.
export default function Snowfall() {
  const ref = useRef(null)

  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas.getContext('2d')
    const root = document.documentElement
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let w = 0
    let h = 0
    let flakes = []
    let raf = 0
    let last = performance.now()
    let rgb = '255,255,255'

    const readColor = () => {
      const light = getComputedStyle(root).colorScheme.includes('light')
      rgb = light ? '120,142,178' : '255,255,255'
      if (still) draw(0)
    }

    const make = (y) => {
      const r = 0.6 + Math.random() ** 2 * 2
      return {
        x: Math.random() * w,
        y: y ?? Math.random() * h,
        r,
        speed: 12 + r * 12 + Math.random() * 8, // px per second
        sway: 6 + Math.random() * 16,
        phase: Math.random() * Math.PI * 2,
        freq: 0.25 + Math.random() * 0.5,
        alpha: 0.3 + Math.random() * 0.45,
      }
    }

    const draw = (t) => {
      ctx.clearRect(0, 0, w, h)
      for (const f of flakes) {
        const x = f.x + Math.sin(f.phase + t * f.freq) * f.sway
        ctx.beginPath()
        ctx.arc(x, f.y, f.r, 0, Math.PI * 2)
        ctx.fillStyle = `rgba(${rgb},${f.alpha})`
        ctx.fill()
      }
    }

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      w = window.innerWidth
      h = window.innerHeight
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      const count = Math.round(Math.min(80, Math.max(24, (w * h) / 20000)))
      flakes = Array.from({ length: count }, () => make())
      if (still) draw(0)
    }

    const tick = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      for (const f of flakes) {
        f.y += f.speed * dt
        if (f.y - f.r > h) Object.assign(f, make(-f.r * 2))
      }
      draw(now / 1000)
      raf = requestAnimationFrame(tick)
    }

    // Pause while the tab is hidden (the app lives in a frame that stays alive
    // when you switch tabs in the shell).
    const onVisibility = () => {
      cancelAnimationFrame(raf)
      if (!still && !document.hidden) {
        last = performance.now()
        raf = requestAnimationFrame(tick)
      }
    }

    resize()
    readColor()
    // Each world sets data-theme on <html>; follow it for the flake colour.
    const themeWatch = new MutationObserver(readColor)
    themeWatch.observe(root, { attributes: true, attributeFilter: ['data-theme'] })
    window.addEventListener('resize', resize)
    document.addEventListener('visibilitychange', onVisibility)
    if (!still) raf = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(raf)
      themeWatch.disconnect()
      window.removeEventListener('resize', resize)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [])

  return (
    <div aria-hidden="true" className="festive-snow pointer-events-none fixed inset-0 z-[-1]">
      <canvas ref={ref} className="absolute inset-0 h-full w-full" />
    </div>
  )
}
