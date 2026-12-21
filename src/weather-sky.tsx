import { useEffect, useRef } from "react"
import { createPortal } from "react-dom"

import type { Weather } from "./weather"

/**
 * Montréal's weather, drawn over the whole window while the clock is hovered:
 * snow drifting down in depth, rain streaking at the wind's angle and
 * splashing at the foot, lightning in a storm, fog rolling across, cloud
 * shadows passing, sun and dust motes on a clear day, stars on a clear night.
 * The window takes the sky's light too, a cool tint under rain and snow.
 *
 * One canvas, pointer-events none, fading in and out. It only draws while
 * shown (and fading out); with reduced motion it draws a single still frame.
 */

type Flake = {
  x: number
  y: number
  r: number
  z: number
  vy: number
  phase: number
  /** 0 a soft single flake, 1 a clump of crystals stuck together, 2 a crystal. */
  kind: 0 | 1 | 2
  variant: number
  /** Its own drift: two wobbles at its own pace and size. */
  f1: number
  f2: number
  a1: number
  a2: number
  rot: number
  rotV: number
  /** How fast a flat flake turns over as it falls. */
  tumble: number
}
type Drop = { x: number; y: number; len: number; z: number; v: number }
type Bit = { x: number; y: number; vx: number; vy: number; life: number }
type Blob = { x: number; y: number; r: number; v: number; a: number }
type Star = { x: number; y: number; r: number; tw: number; ph: number }
type Mote = { x: number; y: number; r: number; vx: number; vy: number; ph: number }

const FADE_MS = 700

export function WeatherSky({ weather, on, theme }: { weather: Weather | null; on: boolean; theme: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  // Stops the drawing loop left running for the last fade-out.
  const stopPrev = useRef<() => void>(() => {})
  const show = on && weather !== null

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !weather) return
    const ctx = canvas.getContext("2d")
    if (!ctx) return
    if (!show) return
    stopPrev.current()
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches

    let w = 0
    let h = 0
    let dpr = 1
    const size = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2)
      w = window.innerWidth
      h = window.innerHeight
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    size()

    const { sky, amount, isDay } = weather
    // Wind in px/s along the ground, capped so nothing turns sideways.
    const windPx = Math.max(-160, Math.min(160, weather.wind * 4))
    const rnd = (a: number, b: number) => a + Math.random() * (b - a)
    const area = () => (w * h) / (1440 * 900)

    // ---- Snow: soft round flakes in three depths. Near ones are larger,
    // faster, blurrier and fainter; far ones small, slow and crisp.
    const flakeSprites = new Map<number, HTMLCanvasElement>()
    const sprite = (r: number, blur: number) => {
      const key = Math.round(r * 4) * 10 + Math.round(blur * 4)
      let s = flakeSprites.get(key)
      if (s) return s
      const pad = Math.ceil(r * (1 + blur * 1.6)) + 2
      s = document.createElement("canvas")
      s.width = s.height = pad * 2 * dpr
      const c = s.getContext("2d")!
      c.scale(dpr, dpr)
      const g = c.createRadialGradient(pad, pad, 0, pad, pad, pad - 1)
      const core = Math.max(0.2, 0.6 - blur * 0.4)
      g.addColorStop(0, "rgba(255,255,255,1)")
      g.addColorStop(core, "rgba(255,255,255,0.9)")
      g.addColorStop(1, "rgba(255,255,255,0)")
      c.fillStyle = g
      c.beginPath()
      c.arc(pad, pad, pad - 1, 0, Math.PI * 2)
      c.fill()
      flakeSprites.set(key, s)
      return s
    }
    // Clumps: several crystals stuck together, a lumpy soft shape. Drawn
    // once in a few variants and scaled.
    const clumps = Array.from({ length: 6 }, () => {
      const S = 32
      const c = document.createElement("canvas")
      c.width = c.height = S * dpr
      const x = c.getContext("2d")!
      x.scale(dpr, dpr)
      const n = 4 + ((Math.random() * 4) | 0)
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2
        const d = Math.random() * 6.5
        const px = S / 2 + Math.cos(a) * d
        const py = S / 2 + Math.sin(a) * d
        const rr = rnd(3.5, 6.5)
        const g = x.createRadialGradient(px, py, 0, px, py, rr)
        g.addColorStop(0, "rgba(255,255,255,0.95)")
        g.addColorStop(0.55, "rgba(255,255,255,0.7)")
        g.addColorStop(1, "rgba(255,255,255,0)")
        x.fillStyle = g
        x.fillRect(0, 0, S, S)
      }
      return c
    })
    // Crystals: six arms with side branches, each a little different.
    const crystals = Array.from({ length: 5 }, () => {
      const S = 40
      const c = document.createElement("canvas")
      c.width = c.height = S * dpr
      const x = c.getContext("2d")!
      x.scale(dpr, dpr)
      x.translate(S / 2, S / 2)
      x.strokeStyle = "rgba(255,255,255,0.95)"
      x.lineCap = "round"
      x.shadowColor = "rgba(255,255,255,0.8)"
      x.shadowBlur = 2
      const arm = rnd(13, 17)
      const branches = [rnd(0.35, 0.5), rnd(0.6, 0.75)]
      const blen = [rnd(3, 5.5), rnd(2, 4)]
      for (let k = 0; k < 6; k++) {
        x.save()
        x.rotate((k * Math.PI) / 3)
        x.lineWidth = 1.3
        x.beginPath()
        x.moveTo(0, 0)
        x.lineTo(0, -arm)
        x.lineWidth = 1
        branches.forEach((b, i) => {
          x.moveTo(0, -arm * b)
          x.lineTo(-blen[i]!, -arm * b - blen[i]! * 0.9)
          x.moveTo(0, -arm * b)
          x.lineTo(blen[i]!, -arm * b - blen[i]! * 0.9)
        })
        x.stroke()
        x.restore()
      }
      // A small bright hexagon at the heart.
      x.fillStyle = "rgba(255,255,255,0.9)"
      x.beginPath()
      for (let k = 0; k < 6; k++) x.lineTo(Math.cos((k * Math.PI) / 3) * 2.4, Math.sin((k * Math.PI) / 3) * 2.4)
      x.fill()
      return c
    })
    const newFlake = (top: boolean): Flake => {
      const z = Math.random() ** 1.6 // most flakes far away
      const r = 0.7 + z * 2.9 * (amount < 0.75 ? 0.75 : 1)
      // Far off they're specks; closer in, clumps, and a few crystals near.
      const k = Math.random()
      const kind: 0 | 1 | 2 = z > 0.55 && k < 0.16 ? 2 : z > 0.3 && k < 0.6 ? 1 : 0
      // Crystals and loose clumps catch the air: slower, and they wander more.
      const drag = kind === 2 ? 0.7 : kind === 1 ? 0.85 : 1
      return {
        x: rnd(-40, w + 40),
        y: top ? rnd(-h * 0.15, -8) : rnd(-20, h),
        r,
        z,
        vy: (26 + z * 62 + rnd(-8, 8)) * drag,
        phase: rnd(0, Math.PI * 2),
        kind,
        variant: (Math.random() * 6) | 0,
        f1: rnd(0.3, 0.9),
        f2: rnd(1.4, 3.2),
        a1: rnd(10, 28) * (0.4 + z) / drag,
        a2: rnd(3, 9) * (0.4 + z) / drag,
        rot: rnd(0, Math.PI * 2),
        rotV: rnd(-1.6, 1.6) * (kind === 0 ? 0 : 1),
        tumble: rnd(0.6, 1.8),
      }
    }

    // ---- Rain: thin streaks along the fall line, three depths.
    const newDrop = (top: boolean, heavy: number): Drop => {
      const z = Math.random() ** 1.3
      return { x: rnd(-w * 0.2, w * 1.1), y: top ? rnd(-h * 0.3, -20) : rnd(-20, h), len: (12 + z * 26) * heavy, z, v: 900 + z * 700 }
    }
    const bits: Bit[] = []

    const flakes: Flake[] = []
    const drops: Drop[] = []
    const fog: Blob[] = []
    const clouds: Blob[] = []
    const stars: Star[] = []
    const motes: Mote[] = []

    const populate = () => {
      flakes.length = drops.length = fog.length = clouds.length = stars.length = motes.length = 0
      if (sky === "snow") for (let i = 0; i < 260 * amount * area(); i++) flakes.push(newFlake(false))
      if (sky === "rain" || sky === "storm" || sky === "drizzle") {
        const n = (sky === "drizzle" ? 180 : sky === "storm" ? 520 : 340) * amount * area()
        for (let i = 0; i < n; i++) drops.push(newDrop(false, sky === "drizzle" ? 0.5 : 1))
      }
      if (sky === "fog") for (let i = 0; i < 7; i++) fog.push({ x: rnd(-0.3, 1.3) * w, y: rnd(0.1, 1) * h, r: rnd(0.35, 0.7) * Math.max(w, h), v: rnd(6, 18) * (i % 2 ? 1 : -1), a: rnd(0.5, 1) })
      if (sky === "partly" || sky === "overcast" || sky === "storm" || sky === "rain")
        for (let i = 0; i < (sky === "partly" ? 3 : 6); i++) clouds.push({ x: rnd(-0.3, 1.3) * w, y: rnd(-0.1, 1.1) * h, r: rnd(0.3, 0.55) * Math.max(w, h), v: 10 + Math.abs(windPx) * 0.15, a: rnd(0.6, 1) })
      if ((sky === "clear" || sky === "partly") && !isDay)
        for (let i = 0; i < 200 * area(); i++) stars.push({ x: rnd(0, w), y: h * 0.8 * Math.random() ** 1.6, r: rnd(0.4, 1.3), tw: rnd(0.6, 2.2), ph: rnd(0, 6.3) })
      if ((sky === "clear" || sky === "partly") && isDay)
        for (let i = 0; i < 46 * area(); i++) motes.push({ x: rnd(0.35, 1) * w, y: rnd(0, 0.75) * h, r: rnd(0.6, 1.8), vx: rnd(-6, 6), vy: rnd(-4, 5), ph: rnd(0, 6.3) })
    }

    // ---- Rain on the glass. The window is a pane between you and the rain:
    // misted over and beaded with droplets, while bigger drops gather, hang,
    // then break away and run down in fits and starts, wiping a clear track
    // through the mist and leaving a line of beads behind. The streaks of
    // rain falling outside show faintly through it.
    const wet = sky === "rain" || sky === "drizzle" || sky === "storm"
    // Three layers: the mist (fixed), the beads, and a scratch layer where
    // each frame the drops' trails are cut through the mist.
    const glass = document.createElement("canvas")
    const g2 = glass.getContext("2d")!
    const mistC = document.createElement("canvas")
    const m2 = mistC.getContext("2d")!
    const compC = document.createElement("canvas")
    const cp = compC.getContext("2d")!
    const darkAtStart = document.documentElement.dataset.theme === "dark"
    const mist = darkAtStart ? "rgba(70,80,94,A)" : "rgba(206,213,222,A)"

    // A water drop as a little lens: clear in the middle, a dark rim (the
    // edge bends the light away), a bright crescent low inside it (light
    // focused through it) and a sharp glint up top.
    const lens = new Map<number, HTMLCanvasElement>()
    const lensFor = (r: number) => {
      const key = Math.max(1, Math.round(r * 2))
      let c = lens.get(key)
      if (c) return c
      const R = key / 2
      const S = Math.ceil(R * 2 + 4)
      c = document.createElement("canvas")
      c.width = c.height = S * dpr
      const x = c.getContext("2d")!
      x.scale(dpr, dpr)
      const cx = S / 2
      const cy = S / 2
      // A soft shadow just below, where the drop sits on the glass.
      const sh = x.createRadialGradient(cx, cy + R * 0.25, R * 0.6, cx, cy + R * 0.25, R * 1.15)
      sh.addColorStop(0, "rgba(0,0,0,0.18)")
      sh.addColorStop(1, "rgba(0,0,0,0)")
      x.fillStyle = sh
      x.fillRect(0, 0, S, S)
      x.save()
      x.beginPath()
      x.arc(cx, cy, R, 0, Math.PI * 2)
      x.clip()
      // Lit from above: the body clear up top, darkening to a heavy lower
      // edge, as a bead on a window looks with the sky behind it.
      const body = x.createRadialGradient(cx, cy - R * 0.35, R * 0.05, cx, cy - R * 0.1, R * 1.3)
      body.addColorStop(0, darkAtStart ? "rgba(170,185,205,0.12)" : "rgba(255,255,255,0.22)")
      body.addColorStop(0.5, darkAtStart ? "rgba(40,48,60,0.12)" : "rgba(120,132,148,0.12)")
      body.addColorStop(0.85, darkAtStart ? "rgba(0,0,0,0.5)" : "rgba(44,54,68,0.5)")
      body.addColorStop(1, darkAtStart ? "rgba(0,0,0,0.7)" : "rgba(30,40,52,0.62)")
      x.fillStyle = body
      x.fillRect(0, 0, S, S)
      // Light gathered low inside the drop.
      const low = x.createRadialGradient(cx, cy + R * 0.45, 0, cx, cy + R * 0.45, R * 0.6)
      low.addColorStop(0, darkAtStart ? "rgba(215,228,245,0.5)" : "rgba(255,255,255,0.85)")
      low.addColorStop(1, "rgba(255,255,255,0)")
      x.fillStyle = low
      x.fillRect(0, 0, S, S)
      x.restore()
      // A crisp dark lower rim.
      x.beginPath()
      x.arc(cx, cy, R - 0.35, Math.PI * 0.1, Math.PI * 0.9)
      x.strokeStyle = darkAtStart ? "rgba(0,0,0,0.55)" : "rgba(30,40,52,0.4)"
      x.lineWidth = Math.max(0.5, R * 0.12)
      x.stroke()
      // The glint, small and sharp, up and to the left.
      const gl = x.createRadialGradient(cx - R * 0.3, cy - R * 0.45, 0, cx - R * 0.3, cy - R * 0.45, R * 0.22)
      gl.addColorStop(0, "rgba(255,255,255,0.95)")
      gl.addColorStop(1, "rgba(255,255,255,0)")
      x.fillStyle = gl
      x.fillRect(0, 0, S, S)
      lens.set(key, c)
      return c
    }
    const bead = (ctx2: CanvasRenderingContext2D, x: number, y: number, r: number, stretch = 1) => {
      const c = lensFor(r)
      const S = c.width / dpr
      ctx2.drawImage(c, x - S / 2, y - (S * stretch) / 2, S, S * stretch)
    }

    // A drop that gathers, hangs, then runs. Its trail is its own: a faint
    // clear streak through the mist behind it, fading out toward the top,
    // and gone once the drop has run off the foot of the window.
    type Run = {
      x: number
      y: number
      r: number
      hold: number
      v: number
      lastBead: number
      seed: number
      path: { x: number; y: number }[]
      /** 1 while running; counts down to 0 once it has left the window. */
      fade: number
      gone: boolean
    }
    const runs: Run[] = []
    const newRun = (anywhere: boolean): Run => ({
      x: rnd(0, w),
      y: anywhere ? rnd(-20, h * 0.9) : rnd(-20, h * 0.5),
      r: Math.random() < 0.7 ? rnd(1.8, 3.6) : rnd(3.6, 6),
      hold: rnd(1.5, 10),
      v: 0,
      lastBead: 0,
      seed: rnd(0, 100),
      path: [],
      fade: 1,
      gone: false,
    })
    // Beads vary: fine ones faint, bigger ones clearer, none all alike.
    const sprinkle = (x: number, y: number, r: number) => {
      g2.globalAlpha = r < 1.2 ? rnd(0.2, 0.55) : rnd(0.45, 0.95)
      bead(g2, x, y, r)
      g2.globalAlpha = 1
    }
    const scatter = (n: number) => {
      for (let i = 0; i < n; i++) {
        // Mostly fine condensation, some medium beads, a few large.
        const k = Math.random()
        const r = k < 0.72 ? rnd(0.45, 1.2) : k < 0.96 ? rnd(1.2, 2.4) : rnd(2.4, 3.6)
        sprinkle(rnd(0, w), rnd(0, h), r)
      }
    }
    const stepGlass = (dt: number, t: number) => {
      scatter(Math.random() < (sky === "drizzle" ? 5 : 10) * dt * area() ? 1 : 0)
      for (let i = runs.length - 1; i >= 0; i--) {
        const d = runs[i]!
        if (d.gone) {
          // Off the foot: its trail fades away, and condensation beads back
          // over where it ran.
          d.fade -= dt / 0.9
          if (d.fade <= 0) {
            for (let k = 0; k < d.path.length; k += 2) {
              const p = d.path[k]!
              if (Math.random() < 0.55) sprinkle(p.x + rnd(-d.r, d.r), p.y + rnd(-2, 2), rnd(0.45, 1.3))
            }
            Object.assign(d, newRun(false), { y: rnd(-20, h * 0.4) })
          }
          continue
        }
        if (d.hold > 0) {
          d.hold -= dt
          d.r = Math.min(7.5, d.r + 0.12 * dt) // gathering
          continue
        }
        // Runs in fits: a surge, then it catches and almost stops.
        const surge = 0.5 + 0.5 * Math.sin(t * 2.3 + d.seed) * Math.sin(t * 0.9 + d.seed * 1.7)
        const target = (40 + d.r * 22) * (0.15 + surge)
        d.v += (target - d.v) * Math.min(1, dt * 4)
        const px = d.x
        const py = d.y
        d.y += d.v * dt
        // Meanders as it finds its way, kinking where it catches.
        d.x += (Math.sin(t * 1.3 + d.seed) * 16 + Math.sin(t * 3.7 + d.seed * 2.3) * 9 + (windPx / 160) * 5) * dt
        const lastP = d.path[d.path.length - 1]
        if (!lastP || Math.hypot(d.x - lastP.x, d.y - lastP.y) > 3) d.path.push({ x: d.x, y: d.y })
        if (d.path.length === 1) d.path.unshift({ x: px, y: py })
        // It sweeps up the beads in its way.
        g2.globalCompositeOperation = "destination-out"
        g2.strokeStyle = "rgba(0,0,0,1)"
        g2.lineWidth = d.r * 1.3
        g2.lineCap = "round"
        g2.beginPath()
        g2.moveTo(px, py)
        g2.lineTo(d.x, d.y)
        g2.stroke()
        g2.globalCompositeOperation = "source-over"
        // Leave a bead behind now and then; the drop loses a little water.
        if (d.y - d.lastBead > d.r * rnd(1.6, 3.5)) {
          d.lastBead = d.y
          if (Math.random() < 0.6) {
            sprinkle(d.x + rnd(-d.r * 0.3, d.r * 0.3), d.y - d.r * rnd(1.4, 2.2), d.r * rnd(0.22, 0.42))
            d.r = Math.max(2, d.r - 0.05)
          }
        }
        // Swallow any big drop it runs into.
        for (let j = runs.length - 1; j >= 0; j--) {
          const o = runs[j]!
          if (o === d || o.gone) continue
          if (Math.abs(o.x - d.x) < d.r + o.r && Math.abs(o.y - d.y) < d.r + o.r) {
            d.r = Math.min(8, Math.sqrt(d.r * d.r + o.r * o.r))
            runs.splice(j, 1)
            if (j < i) i--
          }
        }
        if (d.y - d.r > h) d.gone = true
      }
      // Keep the pane stocked with drops waiting to run.
      const want = (sky === "drizzle" ? 4 : sky === "storm" ? 12 : 7) * area()
      if (runs.length < want && Math.random() < dt * 3) runs.push({ ...newRun(true), r: rnd(1.5, 3) })
      // Big drops hang still for a while, then a few let go.
      for (const d of runs) if (!d.gone && d.hold <= 0 && d.v < 2 && Math.random() < dt * 0.02) d.hold = rnd(1, 5)
    }
    // Each trail, cut through the mist: clearest just behind the drop, and
    // fading to nothing toward where it started.
    const cutTrails = () => {
      cp.globalCompositeOperation = "destination-out"
      cp.lineCap = "round"
      cp.lineJoin = "round"
      for (const d of runs) {
        const P = d.path
        if (P.length < 2) continue
        const top = P[0]!
        const end = P[P.length - 1]!
        const g = cp.createLinearGradient(top.x, top.y, end.x, end.y)
        g.addColorStop(0, "rgba(0,0,0,0)")
        g.addColorStop(0.7, `rgba(0,0,0,${0.22 * d.fade})`)
        g.addColorStop(1, `rgba(0,0,0,${0.5 * d.fade})`)
        cp.strokeStyle = g
        cp.lineWidth = d.r * 1.25
        cp.beginPath()
        cp.moveTo(top.x, top.y)
        for (let k = 1; k < P.length; k++) cp.lineTo(P[k]!.x, P[k]!.y)
        cp.stroke()
      }
      cp.globalCompositeOperation = "source-over"
    }
    const buildGlass = () => {
      if (!wet) return
      for (const [c, x] of [[glass, g2], [mistC, m2], [compC, cp]] as const) {
        c.width = Math.round(w * dpr)
        c.height = Math.round(h * dpr)
        x.setTransform(dpr, 0, 0, dpr, 0, 0)
      }
      const mg = m2.createLinearGradient(0, 0, 0, h)
      mg.addColorStop(0, mist.replace("A", darkAtStart ? "0.12" : "0.14"))
      mg.addColorStop(1, mist.replace("A", darkAtStart ? "0.22" : "0.26"))
      m2.fillStyle = mg
      m2.fillRect(0, 0, w, h)
      scatter((darkAtStart ? 4200 : 2600) * area() * (sky === "drizzle" ? 0.8 : 1))
      runs.length = 0
      const n = (sky === "drizzle" ? 4 : sky === "storm" ? 12 : 7) * area()
      for (let i = 0; i < n; i++) runs.push({ ...newRun(true), hold: rnd(0, 2.5) })
      // Let it rain on the pane for a while first, so it opens already
      // streaked with tracks rather than freshly beaded.
      for (let k = 0; k < 120; k++) stepGlass(1 / 30, k / 30)
    }

    populate()
    buildGlass()

    // Lightning: a bright flash and a flicker after, every few seconds.
    let nextBolt = performance.now() + rnd(1500, 4000)
    let boltAt = -1e9

    const onResize = () => {
      size()
      populate()
      buildGlass()
    }
    window.addEventListener("resize", onResize)

    let raf = 0
    let stopAt = Infinity
    let last = performance.now()
    const frame = (now: number) => {
      if (now > stopAt) return
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const t = now / 1000
      const dark = document.documentElement.dataset.theme === "dark"
      ctx.clearRect(0, 0, w, h)

      // ---- The window takes the sky's light.
      const tint: Record<string, [string, string]> = {
        snow: ["rgba(118,132,150,0.24)", "rgba(150,165,190,0.07)"],
        rain: ["rgba(74,90,108,0.1)", "rgba(8,16,28,0.18)"],
        drizzle: ["rgba(100,112,128,0.08)", "rgba(10,16,26,0.14)"],
        storm: ["rgba(44,54,70,0.2)", "rgba(4,8,16,0.3)"],
        overcast: ["rgba(104,112,124,0.14)", "rgba(0,0,0,0.2)"],
        fog: ["rgba(236,237,239,0.38)", "rgba(110,114,120,0.14)"],
      }
      const tt = tint[sky]
      if (tt) {
        ctx.fillStyle = dark ? tt[1] : tt[0]
        ctx.fillRect(0, 0, w, h)
      }
      if ((sky === "clear" || sky === "partly") && !isDay) {
        // Night: a deep blue settles over the window.
        const g = ctx.createLinearGradient(0, 0, 0, h)
        g.addColorStop(0, dark ? "rgba(8,16,44,0.6)" : "rgba(12,22,58,0.62)")
        g.addColorStop(0.55, dark ? "rgba(10,18,44,0.32)" : "rgba(16,28,64,0.34)")
        g.addColorStop(1, dark ? "rgba(10,18,44,0.14)" : "rgba(20,32,70,0.16)")
        ctx.fillStyle = g
        ctx.fillRect(0, 0, w, h)
      }

      // ---- Sun: a warm bloom from beyond the top right, gently breathing.
      if ((sky === "clear" || sky === "partly") && isDay) {
        const R = Math.max(w, h) * 0.9
        const breathe = 1 + Math.sin(t * 0.6) * 0.04
        const g = ctx.createRadialGradient(w * 0.88, -h * 0.12, 0, w * 0.88, -h * 0.12, R * breathe)
        const a = (dark ? 0.2 : 0.34) * (sky === "partly" ? 0.7 : 1)
        g.addColorStop(0, `rgba(255,226,170,${a})`)
        g.addColorStop(0.35, `rgba(255,206,140,${a * 0.45})`)
        g.addColorStop(1, "rgba(255,200,130,0)")
        ctx.fillStyle = g
        ctx.fillRect(0, 0, w, h)
        // Dust motes caught in the light, glinting as they turn.
        for (const m of motes) {
          if (!reduced) {
            m.x += (m.vx + Math.sin(t * 0.3 + m.ph) * 4) * dt
            m.y += (m.vy + Math.cos(t * 0.25 + m.ph) * 3) * dt
            if (m.x < w * 0.25) m.x = w
            if (m.x > w + 10) m.x = w * 0.3
            if (m.y < -10) m.y = h * 0.75
            if (m.y > h * 0.8) m.y = 0
          }
          const near = Math.hypot(m.x - w * 0.88, m.y + h * 0.12) / R
          const glint = 0.5 + 0.5 * Math.sin(t * 1.7 + m.ph * 3)
          const a2 = Math.max(0, 1 - near) * (0.25 + 0.55 * glint) * (dark ? 0.8 : 1)
          ctx.fillStyle = dark ? `rgba(255,236,200,${a2})` : `rgba(255,250,235,${a2})`
          ctx.beginPath()
          ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2)
          ctx.fill()
        }
      }

      // ---- Stars, twinkling.
      for (const s of stars) {
        // Brightest high up, where the sky is darkest.
        const a = (0.4 + 0.6 * (0.5 + 0.5 * Math.sin(t * s.tw + s.ph))) * (1 - (s.y / h) * 0.7)
        ctx.fillStyle = `rgba(240,244,255,${a})`
        ctx.beginPath()
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2)
        ctx.fill()
      }

      // ---- Cloud shadows passing over.
      for (const c of clouds) {
        if (!reduced) c.x += c.v * dt * (windPx < 0 ? -1 : 1)
        if (c.x - c.r > w) c.x = -c.r
        if (c.x + c.r < 0) c.x = w + c.r
        const a = (dark ? 0.22 : 0.09) * c.a * (sky === "partly" ? 0.8 : 1)
        const g = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, c.r)
        g.addColorStop(0, dark ? `rgba(0,0,0,${a})` : `rgba(40,50,64,${a})`)
        g.addColorStop(1, "rgba(0,0,0,0)")
        ctx.fillStyle = g
        ctx.fillRect(0, 0, w, h)
      }

      // ---- Fog rolling across.
      for (const f of fog) {
        if (!reduced) f.x += f.v * dt
        if (f.x - f.r > w) f.x = -f.r
        if (f.x + f.r < 0) f.x = w + f.r
        const g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r)
        const a = (dark ? 0.12 : 0.34) * f.a
        g.addColorStop(0, dark ? `rgba(190,195,200,${a})` : `rgba(250,250,251,${a})`)
        g.addColorStop(1, "rgba(250,250,251,0)")
        ctx.fillStyle = g
        ctx.fillRect(0, 0, w, h)
      }

      // ---- Snow. The air moves in gusts that come and go, sweeping the
      // flakes sideways together and now and then holding them up; within
      // that each flake wanders on its own, flutters, turns and tumbles.
      if (flakes.length) {
        const gust = Math.sin(t * 0.13) * 0.6 + Math.sin(t * 0.31 + 1.3) * 0.3 + Math.sin(t * 0.77 + 2.1) * 0.15
        const gustPx = gust * 70
        const lift = 1 - Math.max(0, Math.sin(t * 0.19 + 0.7)) * 0.3
        for (const f of flakes) {
          if (!reduced) {
            const flutter = 1 + 0.28 * Math.sin(t * f.f2 * 1.3 + f.phase)
            f.y += f.vy * flutter * lift * dt
            f.x +=
              ((windPx + gustPx) * (0.3 + f.z * 0.7) +
                Math.sin(t * f.f1 + f.phase) * f.a1 +
                Math.sin(t * f.f2 + f.phase * 1.7) * f.a2) *
              dt
            f.rot += f.rotV * dt
            if (f.y > h + 14 || f.x < -70 || f.x > w + 70)
              Object.assign(f, newFlake(true), { x: rnd(-40, w + 40) - (windPx + gustPx) * 0.6 })
          }
          const blur = Math.max(0, f.z - 0.78) * 2.4 // only the very nearest go soft
          ctx.globalAlpha = Math.min(1, 0.4 + f.z * 0.6) * (1 - blur * 0.15)
          if (f.kind === 0 || blur > 0.25) {
            const s = sprite(f.r, blur)
            const size2 = s.width / dpr
            ctx.drawImage(s, f.x - size2 / 2, f.y - size2 / 2, size2, size2)
          } else {
            const img = f.kind === 1 ? clumps[f.variant % clumps.length]! : crystals[f.variant % crystals.length]!
            const size2 = f.r * (f.kind === 1 ? 4.4 : 4.6)
            // A flat crystal turning over shows narrower, then wide again.
            const turn = f.kind === 2 ? Math.max(0.3, Math.abs(Math.cos(t * f.tumble + f.phase))) : 1
            ctx.save()
            ctx.translate(f.x, f.y)
            ctx.rotate(f.rot)
            ctx.scale(turn, 1)
            ctx.drawImage(img, -size2 / 2, -size2 / 2, size2, size2)
            ctx.restore()
          }
        }
        ctx.globalAlpha = 1
      }

      // ---- Rain, in three passes from far to near.
      if (drops.length) {
        // Rain is never quite plumb: a little slant even on a still day.
        const vx = (Math.abs(windPx) < 30 ? (windPx < 0 ? -30 : 30) : windPx) * 1.4
        for (let layer = 0; layer < 3; layer++) {
          const lo = layer / 3
          const hi = (layer + 1) / 3
          // Seen through the wet pane, so fainter than open air.
          const alpha = (sky === "drizzle" ? 0.55 : 1) * (0.1 + layer * 0.08) * (dark ? 1.2 : 1) * 0.6
          const ink = dark ? "205,218,236" : "64,80,100"
          ctx.lineWidth = 0.55 + layer * 0.3
          ctx.lineCap = "round"
          // Each streak drawn as a faint tail and a brighter head, so it reads
          // as a falling drop smeared by motion, not a scratch.
          const tails = new Path2D()
          const heads = new Path2D()
          for (const d of drops) {
            if (d.z < lo || d.z >= hi) continue
            if (!reduced) {
              d.y += d.v * dt
              d.x += vx * dt * (0.6 + d.z * 0.4)
              if (d.y > h) {
                if (layer === 2 && Math.random() < 0.5)
                  for (let k = 0; k < 2 + ((Math.random() * 2) | 0); k++)
                    bits.push({ x: d.x, y: h - 2, vx: rnd(-70, 70) + vx * 0.2, vy: rnd(-170, -70), life: rnd(0.25, 0.45) })
                Object.assign(d, newDrop(true, sky === "drizzle" ? 0.5 : 1))
              }
            }
            const k = d.len / d.v
            const tx = d.x - vx * k
            const ty = d.y - d.len
            const mx = d.x - vx * k * 0.45
            const my = d.y - d.len * 0.45
            tails.moveTo(tx, ty)
            tails.lineTo(mx, my)
            heads.moveTo(mx, my)
            heads.lineTo(d.x, d.y)
          }
          ctx.strokeStyle = `rgba(${ink},${alpha * 0.35})`
          ctx.stroke(tails)
          ctx.strokeStyle = `rgba(${ink},${alpha})`
          ctx.stroke(heads)
        }
        // Splashes at the foot of the window.
        ctx.fillStyle = dark ? "rgba(200,216,236,0.45)" : "rgba(60,76,96,0.4)"
        for (let i = bits.length - 1; i >= 0; i--) {
          const b = bits[i]!
          b.life -= dt
          if (b.life <= 0) {
            bits.splice(i, 1)
            continue
          }
          b.vy += 900 * dt
          b.x += b.vx * dt
          b.y += b.vy * dt
          ctx.globalAlpha = Math.min(1, b.life * 4)
          ctx.fillRect(b.x, b.y, 1.4, 1.4)
        }
        ctx.globalAlpha = 1
      }


      // ---- The pane: mist slowly closing back over cleared tracks, new
      // beads landing, and the big drops gathering and running.
      if (wet) {
        if (!reduced) {
          stepGlass(dt, t)
        }
        cp.globalCompositeOperation = "copy"
        cp.drawImage(mistC, 0, 0, w, h)
        cutTrails()
        ctx.drawImage(compC, 0, 0, w, h)
        ctx.drawImage(glass, 0, 0, w, h)
        for (const d of runs) if (!d.gone) bead(ctx, d.x, d.y, d.r, d.hold > 0 ? 1 : 1 + Math.min(0.35, d.v / 260))
      }

      // ---- Lightning.
      if (sky === "storm" && !reduced) {
        if (now > nextBolt) {
          boltAt = now
          nextBolt = now + rnd(3500, 9000)
        }
        const s = (now - boltAt) / 1000
        const flash = Math.max(0, 1 - s / 0.12) * 0.9 + (s > 0.16 ? Math.max(0, 1 - (s - 0.16) / 0.22) * 0.55 : 0)
        if (flash > 0) {
          ctx.fillStyle = dark ? `rgba(220,228,255,${flash * 0.45})` : `rgba(255,255,255,${flash * 0.6})`
          ctx.fillRect(0, 0, w, h)
        }
      }

      if (!reduced) raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)

    const stop = () => {
      cancelAnimationFrame(raf)
      window.removeEventListener("resize", onResize)
    }
    stopPrev.current = stop
    return () => {
      // Keep drawing through the fade-out, then stop.
      stopAt = performance.now() + FADE_MS + 50
      window.setTimeout(stop, FADE_MS + 100)
    }
  }, [show, weather, theme])

  return createPortal(
    <canvas
      ref={canvasRef}
      aria-hidden
      className="weather-sky"
      style={{ opacity: show ? 1 : 0 }}
    />,
    document.body,
  )
}
