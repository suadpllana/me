import { useEffect, useRef } from "react";

// Gentle snowfall behind the content: a fixed canvas of drifting flakes plus a
// snowdrift along the bottom edge. Flakes sway, fall at different speeds by
// size (big = near = faster) and wrap around. With reduced motion the flakes
// are drawn once and stay still. The canvas sits under #root's content
// (-z-10 inside its stacking context), so it never covers text.
export default function Snowfall() {
  const ref = useRef(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas.getContext("2d");
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let w = 0;
    let h = 0;
    let flakes = [];
    let raf = 0;
    let last = performance.now();

    const make = (y) => {
      const r = 0.8 + Math.random() ** 2 * 2.8;
      return {
        x: Math.random() * w,
        y: y ?? Math.random() * h,
        r,
        speed: 14 + r * 16 + Math.random() * 10, // px per second
        sway: 8 + Math.random() * 22,
        phase: Math.random() * Math.PI * 2,
        freq: 0.3 + Math.random() * 0.6,
        alpha: 0.45 + Math.random() * 0.5,
      };
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.round(Math.min(140, Math.max(45, (w * h) / 11000)));
      flakes = Array.from({ length: count }, () => make());
      if (still) draw(0);
    };

    const draw = (t) => {
      ctx.clearRect(0, 0, w, h);
      for (const f of flakes) {
        const x = f.x + Math.sin(f.phase + t * f.freq) * f.sway;
        ctx.beginPath();
        ctx.arc(x, f.y, f.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255,255,255,${f.alpha})`;
        ctx.fill();
      }
    };

    const tick = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      for (const f of flakes) {
        f.y += f.speed * dt;
        if (f.y - f.r > h) Object.assign(f, make(-f.r * 2));
      }
      draw(now / 1000);
      raf = requestAnimationFrame(tick);
    };

    resize();
    window.addEventListener("resize", resize);
    if (!still) raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10">
      <canvas ref={ref} className="absolute inset-0 w-full h-full" />
      <svg
        className="absolute inset-x-0 bottom-0 w-full h-16 sm:h-20"
        viewBox="0 0 1200 80"
        preserveAspectRatio="none"
      >
        <path
          d="M0 40 C120 18 220 22 330 38 S560 62 690 40 S930 14 1050 34 S1170 46 1200 36 V80 H0 Z"
          fill="#cdd6f5"
          opacity="0.55"
        />
        <path
          d="M0 58 C140 36 260 44 380 56 S620 72 760 54 S1010 38 1120 52 S1190 58 1200 54 V80 H0 Z"
          fill="#eef2ff"
          opacity="0.9"
        />
      </svg>
    </div>
  );
}
