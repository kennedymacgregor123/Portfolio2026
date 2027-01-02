import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react"
import { ArrowUpRight } from "lucide-react"

import "./project-stage.css"

import { Playing } from "./playing"
import { PROJECTS, type OpenProject, type Project } from "./projects"

/** The space between the centre card and its neighbours: less on phones. */
const gap = () => (window.matchMedia("(min-width: 640px) and (min-height: 500px)").matches ? 34 : 14)
/** How long the glide from one project to the next takes. */
const GLIDE_MS = 720

const N = PROJECTS.length
/* A long native scroller turns the loop: its position, modulo the projects,
   is what shows. It starts in the middle and quietly returns there, so it
   never meets an end. */
const SLOTS = N * 60
const MID = SLOTS / 2
/** The project last in frame, so coming back from a project page finds it there. */
let lastSlot = MID
const mod = (n: number) => ((n % N) + N) % N
/** How far project `i` sits from the centre, the short way round. */
const offset = (i: number, p: number) => mod(i - p + N / 2) - N / 2
const clamp = (n: number) => Math.min(1, Math.max(0, n))
const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches

/**
 * A project's hero drawn tiny for the rail: laid out at a comfortable size,
 * then scaled down, so it reads as a miniature of the real thing.
 */
const THUMB = 36
function Thumb({ project }: { project: Project }) {
  const LAYOUT = 280
  return (
    <span className="stage-thumb-inner" style={{ width: LAYOUT, height: LAYOUT, scale: String(THUMB / LAYOUT) }} aria-hidden inert>
      {project.preview ?? project.hero}
    </span>
  )
}

/** The rail of thumbnails, down the left on wide screens. */
function Rail({ index, onPick }: { index: number; onPick: (i: number) => void }) {
  return (
    <div role="tablist" aria-label="Projects" aria-orientation="vertical" className="stage-rail float-glass flex flex-col justify-center gap-2.5">
      {/* The miniature holds the hero's own buttons, so the tab is a layer
          over it rather than a button around it. */}
      {PROJECTS.map((p, i) => (
        <div key={p.id} className={`stage-thumb ${i === index ? "is-active" : ""}`}>
          <span className="stage-thumb-frame">
            <Thumb project={p} />
          </span>
          <button
            type="button"
            role="tab"
            aria-selected={i === index}
            aria-label={p.title}
            title={p.title}
            onClick={() => onPick(i)}
            className="stage-thumb-hit"
          />
        </div>
      ))}
    </div>
  )
}

/** Sent to the window to turn the carousel back to its first project. */
export const HOME_START = "home-start"

/**
 * The projects as an endless vertical loop. The one in the centre locks into
 * frame and plays; its neighbours wait smaller above and below, fading towards
 * the edges. The wheel, a swipe, the arrow keys and the rail all turn it.
 */
export function ProjectStage({ onOpen }: { onOpen: OpenProject }) {
  const scroller = useRef<HTMLDivElement>(null)
  const view = useRef<HTMLDivElement>(null)
  const cards = useRef<(HTMLDivElement | null)[]>([])
  const stepPx = useRef(1)
  const dot = useRef<HTMLSpanElement>(null)
  const last = useRef<number[]>(PROJECTS.map((_, i) => offset(i, lastSlot)))
  const [near, setNear] = useState(() => mod(lastSlot))
  /* Each project plays when it locks in. It is wound back only while out of
     sight, on its way round the far side of the loop. */
  const [plays, setPlays] = useState(() => PROJECTS.map(() => ({ live: false, run: 0 })))
  const tween = useRef(0)
  const goal = useRef<number | null>(null)
  /* The project in frame. Only the visitor moves it: a resize puts it back. */
  const slot = useRef(lastSlot)
  const moved = useRef(false)
  /* Where a swipe began: it turns one project at most. */
  const swipeFrom = useRef<number | null>(null)

  const draw = useCallback(() => {
    const el = scroller.current
    if (!el) return
    const p = el.scrollTop / stepPx.current
    const H = view.current!.clientHeight
    /* The dot keeps level with the thumbnails. Past the last project it fades
       off the foot of the line and comes back in at the head. */
    const along = mod(p + 0.5)
    const edge = Math.min(along, N - along)
    dot.current!.style.top = `${(along / N) * 100}%`
    dot.current!.style.opacity = String(Math.min(1, edge / 0.3))
    const wrapped: number[] = []
    PROJECTS.forEach((_, i) => {
      const d = offset(i, p)
      if (Math.abs(d - last.current[i]!) > N / 2) wrapped.push(i)
      last.current[i] = d
      const c = cards.current[i]
      if (!c) return
      const a = Math.min(Math.abs(d), 1.5)
      const s = 1 - 0.14 * Math.min(a, 1)
      const opacity = a < 1 ? 1 - 0.25 * a : Math.max(0, 0.75 * (1 - (a - 1) / 0.4))
      c.style.transform = `translate3d(0, ${(H - c.offsetHeight) / 2 + d * stepPx.current}px, 0) scale(${s})`
      c.style.opacity = String(opacity)
      c.style.visibility = opacity ? "visible" : "hidden"
      c.style.zIndex = String(3 - Math.round(a))
      /* Below the centre a card shows only its head, so its title waits there
         and settles to the foot as it locks. Its picture keeps out of the
         title's way until the card is nearly in. */
      c.querySelector<HTMLElement>(".loop-hero")!.style.opacity = String(clamp((0.9 - d) / 0.5))
      const cap = c.querySelector<HTMLElement>(".grid-caption")!
      const blurb = cap.querySelector<HTMLElement>(".project-blurb")!
      const down = blurb.offsetHeight * clamp(-d) - (c.offsetHeight - cap.offsetHeight - 26) * clamp(d)
      cap.style.transform = `translateY(${down}px)`
      blurb.style.opacity = cap.querySelector<SVGElement>(".grid-arrow")!.style.opacity = String(clamp(1 - a * 1.6))
    })
    if (wrapped.length) setPlays((s) => s.map((x, i) => (wrapped.includes(i) && x.live ? { live: false, run: x.run + 1 } : x)))
    const r = Math.round(p)
    setNear(mod(r))
    if (Math.abs(p - r) < 0.006) {
      const i = mod(r)
      setPlays((s) => (s[i]!.live ? s : s.map((x, k) => (k === i ? { ...x, live: true } : x))))
    }
  }, [])

  /* One step of the scroller is one card's travel, so the cards keep to the finger. */
  useLayoutEffect(() => {
    const el = scroller.current!
    const fit = () => {
      const c = cards.current[0]!
      stepPx.current = Math.round(c.offsetHeight * 0.93 + gap())
      el.style.setProperty("--step", `${stepPx.current}px`)
      el.scrollTop = slot.current * stepPx.current
      draw()
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    // A caption can change height by itself, as when its font arrives.
    const captions = new ResizeObserver(draw)
    el.querySelectorAll(".grid-caption").forEach((c) => captions.observe(c))
    return () => {
      ro.disconnect()
      captions.disconnect()
    }
  }, [draw])

  // A hero wound back is a new element: place it before it is seen.
  useLayoutEffect(draw, [draw, plays])

  const go = useCallback((target: number) => {
    const el = scroller.current!
    cancelAnimationFrame(tween.current)
    goal.current = target
    slot.current = lastSlot = target
    moved.current = true
    swipeFrom.current = null
    /* In steps, not pixels: a resize on the way changes the size of a step. */
    const from = el.scrollTop / stepPx.current
    const done = () => {
      el.scrollTop = target * stepPx.current
      el.style.scrollSnapType = ""
      goal.current = null
    }
    if (reduced()) return done()
    el.style.scrollSnapType = "none"
    const t0 = performance.now()
    const tick = (now: number) => {
      const t = clamp((now - t0) / GLIDE_MS)
      const e = t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2
      el.scrollTop = (from + (target - from) * e) * stepPx.current
      if (t < 1) tween.current = requestAnimationFrame(tick)
      else done()
    }
    tween.current = requestAnimationFrame(tick)
  }, [])
  /* Where it is, or is on its way to. */
  const here = () => goal.current ?? Math.round(scroller.current!.scrollTop / stepPx.current)
  const step = useCallback((d: 1 | -1) => go(here() + d), [go])
  const pick = (i: number) => {
    const h = here()
    const d = Math.round(offset(i, mod(h)))
    if (d) go(h + d)
  }

  useEffect(() => {
    const el = scroller.current!
    /* One wheel gesture turns one project. What is left of its momentum is
       let go: only a pause or a fresh push starts the next. */
    let until = 0
    let last = 0
    let size = 0
    let armed = true
    let pushed = 0
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || Math.abs(e.deltaY) < Math.abs(e.deltaX)) return
      e.preventDefault()
      /* When it was sent, not when it arrived: a busy moment must not look like a pause. */
      const now = e.timeStamp
      const by = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY
      const fresh = now - last > 140 || Math.abs(by) > size * 1.6 + 6
      last = now
      size = Math.abs(by)
      if (now < until) return
      if (fresh && !armed) {
        armed = true
        pushed = 0
      }
      if (!armed) return
      pushed += by
      if (Math.abs(pushed) < 12) return
      armed = false
      until = now + GLIDE_MS * 0.8
      step(pushed > 0 ? 1 : -1)
      pushed = 0
    }
    let held = false
    const onLift = (e: TouchEvent) => {
      held = e.touches.length > 0
      if (!held) rest()
    }
    const onTouch = () => {
      held = true
      moved.current = true
      cancelAnimationFrame(tween.current)
      goal.current = null
      el.style.scrollSnapType = ""
      swipeFrom.current = Math.round(el.scrollTop / stepPx.current)
    }
    let idle = 0
    /* Once still: note where it is, and finish the turn if a long swipe was
       stopped short of it. Never while a finger holds it. */
    const rest = () => {
      window.clearTimeout(idle)
      idle = window.setTimeout(() => {
        if (goal.current !== null || held) return
        const p = el.scrollTop / stepPx.current
        const at = Math.round(p)
        if (Math.abs(p - at) > 0.02) return go(at)
        slot.current = Math.abs(at - MID) > N * 12 ? MID + mod(at) : at
        lastSlot = slot.current
        if (slot.current !== at) el.scrollTop = slot.current * stepPx.current
      }, 200)
    }
    const onScroll = () => {
      const want = slot.current * stepPx.current
      if (!moved.current && Math.abs(el.scrollTop - want) > 1) el.scrollTop = want
      const from = swipeFrom.current
      if (from !== null) {
        const by = el.scrollTop / stepPx.current - from
        if (Math.abs(by) > 1) el.scrollTop = (from + Math.sign(by)) * stepPx.current
      }
      draw()
      rest()
    }
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement | null)?.closest("input, textarea, [role=radiogroup], nav")) return
      const d = e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : e.key === "ArrowUp" || e.key === "ArrowLeft" ? -1 : 0
      if (!d) return
      e.preventDefault()
      step(d)
    }
    const onStart = () => pick(0)
    window.addEventListener(HOME_START, onStart)
    el.addEventListener("wheel", onWheel, { passive: false })
    el.addEventListener("touchstart", onTouch, { passive: true })
    el.addEventListener("touchend", onLift, { passive: true })
    el.addEventListener("touchcancel", onLift, { passive: true })
    el.addEventListener("scroll", onScroll, { passive: true })
    window.addEventListener("keydown", onKey)
    return () => {
      el.removeEventListener("wheel", onWheel)
      el.removeEventListener("touchstart", onTouch)
      el.removeEventListener("touchend", onLift)
      el.removeEventListener("touchcancel", onLift)
      el.removeEventListener("scroll", onScroll)
      window.removeEventListener("keydown", onKey)
      window.removeEventListener(HOME_START, onStart)
      window.clearTimeout(idle)
      cancelAnimationFrame(tween.current)
    }
  }, [draw, go, step])

  /* The rail is mounted only where it shows: a hidden one would leave its
     miniatures measuring a zero-size box. */
  const [wide, setWide] = useState(() => window.matchMedia("(min-width: 640px)").matches)
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 640px)")
    const on = () => setWide(mq.matches)
    mq.addEventListener("change", on)
    return () => mq.removeEventListener("change", on)
  }, [])

  return (
    <div className="loop">
      <div ref={scroller} className="loop-scroll" tabIndex={-1}>
        <div ref={view} className="loop-view">
          {PROJECTS.map((p, i) => {
            const on = near === i
            const play = plays[i]!
            return (
              <div key={p.id} ref={(el) => {
                  cards.current[i] = el
                }}
                className={`loop-card case-media p-${p.id} ${on ? "is-on" : ""}`} data-playing={play.live}>
                <div className={`loop-face project-card ${on && play.live ? "" : "is-held"}`}>
                  <Playing.Provider value={play.live}>
                    <div key={play.run} className="hero-slide loop-hero pointer-events-none absolute inset-x-0 top-0" inert>{p.hero}</div>
                  </Playing.Provider>
                  <div className="grid-caption float-glass absolute inset-x-(--caption-gap) bottom-(--caption-gap) px-4 py-3.5">
                    <div className="flex items-center justify-between gap-3">
                      <h2 className="project-title">{p.title}</h2>
                      <ArrowUpRight className="grid-arrow size-4 shrink-0 text-[#7a7a77]" strokeWidth={1.8} aria-hidden />
                    </div>
                    <p className="project-blurb mt-0.5 text-[13px]">{p.blurb}</p>
                  </div>
                  <a href={p.href} aria-label={on ? `Open ${p.title}` : `Show ${p.title}`} tabIndex={on ? 0 : -1} className="absolute inset-0 rounded-[inherit] focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-foreground"
                    onClick={(e) => {
                      if (on) return onOpen(e, p.href)
                      e.preventDefault()
                      pick(i)
                    }}
                  />
                </div>
              </div>
            )
          })}
        </div>
        <div className="loop-track" style={{ height: `calc(var(--step) * ${SLOTS - 1})` }} aria-hidden>
          {Array.from({ length: SLOTS }, (_, i) => <i key={i} style={{ top: `calc(var(--step) * ${i})` }} />)}
        </div>
      </div>
      <div className="loop-line" aria-hidden><span ref={dot} /></div>
      {wide && (
        <div className="loop-rail">
          <Rail index={near} onPick={pick} />
        </div>
      )}
    </div>
  )
}
