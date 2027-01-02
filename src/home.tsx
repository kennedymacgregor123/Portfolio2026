import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react"
import { createPortal } from "react-dom"
import { ArrowRight, ArrowUpRight, GalleryHorizontalEnd, LayoutGrid, List } from "lucide-react"

import { ProjectStage } from "./project-stage"
import { fact, PROJECTS, type OpenProject, type Project } from "./projects"

/*
 * The home page: one frame holding the work. As a carousel it fits the
 * screen, one project at a time; as a grid or a list it grows to hold them
 * all. The switch in the top row picks, and is remembered. Phones have no
 * switch and always show the grid.
 */

export type Mode = "carousel" | "grid" | "list"
const MODES: { value: Mode; label: string; icon: typeof List }[] = [
  { value: "carousel", label: "Carousel", icon: GalleryHorizontalEnd },
  { value: "grid", label: "Grid", icon: LayoutGrid },
  { value: "list", label: "List", icon: List },
]
const MODE_KEY = "home-view"

function savedMode(): Mode {
  try {
    const m = localStorage.getItem(MODE_KEY)
    return m === "grid" || m === "list" ? m : "carousel"
  } catch {
    return "carousel"
  }
}

/* The chosen view is a small shared store, so the top row can hold the switch. */
let current: Mode = savedMode()
const listeners = new Set<() => void>()
const phone = window.matchMedia("(max-width: 639px)")
function subscribe(fn: () => void) {
  listeners.add(fn)
  phone.addEventListener("change", fn)
  return () => {
    listeners.delete(fn)
    phone.removeEventListener("change", fn)
  }
}
/* A phone's grid leaves the saved choice alone, for when the window is wider. */
const shown = (): Mode => (phone.matches ? "grid" : current)
function changeMode(m: Mode) {
  current = m
  try {
    localStorage.setItem(MODE_KEY, m)
  } catch {
    /* Private mode: the choice just won't be remembered. */
  }
  listeners.forEach((fn) => fn())
}
export function useMode() {
  return [useSyncExternalStore(subscribe, shown), changeMode] as const
}

/**
 * Carousel, Grid or List, icon-only, in the top row. Arrow keys move
 * between the options.
 */
export function ModeSwitch({ mode, onChange }: { mode: Mode; onChange: (m: Mode) => void }) {
  return (
    <div
      role="radiogroup"
      aria-label="Show projects as"
      aria-orientation="horizontal"
      className="mode-switch float-glass flex gap-0.5 rounded-full p-1"
    >
      {MODES.map((m, i) => {
        const active = m.value === mode
        const Icon = m.icon
        return (
          <button
            key={m.value}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={m.label}
            tabIndex={active ? 0 : -1}
            title={m.label}
            onClick={() => onChange(m.value)}
            onKeyDown={(e) => {
              const back = e.key === "ArrowLeft" || e.key === "ArrowUp"
              const fwd = e.key === "ArrowRight" || e.key === "ArrowDown"
              if (!back && !fwd) return
              e.preventDefault()
              e.stopPropagation()
              const next = MODES[(i + (fwd ? 1 : MODES.length - 1)) % MODES.length]!
              onChange(next.value)
              ;(e.currentTarget.parentElement?.querySelector(`[data-mode="${next.value}"]`) as HTMLElement | null)?.focus()
            }}
            data-mode={m.value}
            className={`mode-option ${active ? "is-active" : ""}`}
          >
            <Icon className="size-4" strokeWidth={1.8} aria-hidden />
          </button>
        )
      })}
    </div>
  )
}

/* On phones the cards stack: how far apart they sit (--card-gap in
   top-row.css, which also sets the space above and below them), and how
   faded the far edge of a card gets while another one is in focus (0 is clear,
   1 is gone). The edge nearest the card in focus stays clear. */
const PHONE_GAP = "gap-[var(--card-gap)]"
const PHONE_FADE = 0.95

/**
 * On phones, fades every card but the one in focus, more and more with distance
 * from it: a veil of the panel's own colour lies over each card, clear at the
 * near edge. It is fitted to the part on screen, so a card below is all but gone
 * by the foot of the screen, and one above by the header. The point of focus runs
 * from the first card's middle to the last one's as the page scrolls from top
 * to foot, so each card has its turn on any height of screen. Positions are
 * measured only when the layout changes; scrolling only sets the
 * veils' opacity and their transform.
 */
function usePhoneFade(grid: React.RefObject<HTMLDivElement | null>) {
  useLayoutEffect(() => {
    const el = grid.current!
    const cards = [...el.children] as HTMLElement[]
    const veils = cards.map((c) => c.querySelector<HTMLElement>(".card-veil")!)
    const still = window.matchMedia("(prefers-reduced-motion: reduce)")
    let mids: number[] = []
    let tops: number[] = []
    let heights: number[] = []
    let header = 0
    let room = 0
    let frame = 0
    const draw = () => {
      frame = 0
      const on = phone.matches && !still.matches && room > 0
      const first = mids[0]!
      const focus = first + (mids[mids.length - 1]! - first) * Math.min(1, Math.max(0, window.scrollY / room))
      veils.forEach((v, i) => {
        if (!on) return void (v.style.opacity = "0")
        /* How far focus has gone towards the neighbour: 0 here, 1 there. Two
           cards trading places are both clear halfway. */
        const next = mids[i + (focus > mids[i]! ? 1 : -1)]
        const away = next === undefined ? 0 : Math.min(1, (focus - mids[i]!) / (next - mids[i]!))
        const t = Math.max(0, (away - 0.4) / 0.6)
        v.style.opacity = String(PHONE_FADE * t * t * (3 - 2 * t))
        /* Each runs a little past the edge it fades towards, so a phone's
           shrinking address bar never uncovers its end. */
        const top = tops[i]! - window.scrollY
        const h = heights[i]!
        const fit = (seen: number) => Math.min(1, Math.max(0.1, seen / h))
        v.style.transform =
          focus > mids[i]! ? `translateY(100%) scaleY(${-fit(top + h - header + 20)})` : `scaleY(${fit(window.innerHeight + 60 - top)})`
      })
    }
    const measure = () => {
      mids = cards.map((c) => c.offsetTop + c.offsetHeight / 2)
      tops = cards.map((c, i) => c.getBoundingClientRect().top + window.scrollY + veils[i]!.offsetTop)
      heights = veils.map((v) => v.offsetHeight)
      header = document.querySelector<HTMLElement>(".top-row")?.offsetHeight ?? 0
      room = document.documentElement.scrollHeight - window.innerHeight
      draw()
    }
    const onScroll = () => {
      frame ||= requestAnimationFrame(draw)
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    window.addEventListener("resize", measure)
    window.addEventListener("scroll", onScroll, { passive: true })
    still.addEventListener("change", draw)
    return () => {
      cancelAnimationFrame(frame)
      ro.disconnect()
      window.removeEventListener("resize", measure)
      window.removeEventListener("scroll", onScroll)
      still.removeEventListener("change", draw)
    }
  }, [grid])
}

/**
 * Every project at once, as a bento that fills the screen: the first
 * project large on the left, the rest stacked beside it (and, as more are
 * added, in rows below). Each tile is the project's live hero with its
 * title and blurb on a pane of frosted glass floating at its foot.
 */
function ProjectGrid({ onOpen }: { onOpen: OpenProject }) {
  const grid = useRef<HTMLDivElement>(null)
  usePhoneFade(grid)
  return (
    <div ref={grid} className={`grid-fit mx-auto grid w-full max-w-[64rem] ${PHONE_GAP} sm:grid-cols-2 sm:gap-5 lg:grid-cols-3 lg:auto-rows-[minmax(15rem,1fr)]`}>
      {PROJECTS.map((p, i) => {
        const lead = i === 0
        return (
          <div key={p.id} className="relative sm:contents">
            <a
              href={p.href}
              onClick={(e) => onOpen(e, p.href)}
              style={{ "--d": `${i * 70}ms` } as React.CSSProperties}
              className={`project-card case-media group relative block overflow-hidden no-underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-foreground lg:aspect-auto ${
                lead ? "max-sm:pt-[calc(50.5%+3rem)] max-sm:pb-(--caption-gap) sm:col-span-2 sm:aspect-[16/10] lg:col-span-2 lg:row-span-2" : "aspect-[4/5]"
              }`}
            >
              {/* The hero fills the tile above the caption pane. On phones the lead's
                  pane sits in the flow, as far below where the window fades out as
                  the window is from the card's top. */}
              <div className={`hero-slide pointer-events-none absolute inset-x-0 top-0 ${lead ? "max-sm:top-3.5 max-sm:aspect-[5/3] sm:bottom-[7.5rem] lg:bottom-[5.5rem]" : "bottom-[7.5rem] lg:bottom-[6.25rem]"}`}>
                {lead ? p.hero : (p.preview ?? p.hero)}
              </div>
              <div className={`grid-caption float-glass absolute inset-x-(--caption-gap) bottom-(--caption-gap) px-4 py-3.5 ${lead ? "max-sm:relative max-sm:inset-auto max-sm:mx-(--caption-gap)" : ""}`}>
                <div className="flex items-center justify-between gap-3">
                  <h3 className="project-title">{p.title}</h3>
                  <ArrowUpRight className="grid-arrow size-4 shrink-0 text-[#7a7a77]" strokeWidth={1.8} aria-hidden />
                </div>
                <p className={`project-blurb mt-0.5 text-[13px] ${lead ? "line-clamp-3" : "line-clamp-3 lg:line-clamp-2"}`}>{p.blurb}</p>
              </div>
            </a>
            <span className="card-veil sm:hidden" aria-hidden />
          </div>
        )
      })}
    </div>
  )
}

/**
 * The projects as an index, one row each. On a screen with a pointer, a
 * small preview of the hovered project follows the cursor.
 */
function ProjectList({ onOpen }: { onOpen: OpenProject }) {
  const [hovered, setHovered] = useState<string | null>(null)
  const preview = useRef<HTMLDivElement>(null)
  const target = useRef({ x: 0, y: 0 })
  const pos = useRef({ x: 0, y: 0 })
  /* Only mounted where there's a pointer to follow: a hidden, zero-size
     preview would leave the heroes measuring nothing. */
  const [canHover] = useState(() => window.matchMedia("(hover: hover)").matches)

  // The preview trails the cursor a little, easing toward it each frame.
  useEffect(() => {
    if (!hovered) return
    let raf = 0
    const tick = () => {
      pos.current.x += (target.current.x - pos.current.x) * 0.18
      pos.current.y += (target.current.y - pos.current.y) * 0.18
      if (preview.current) preview.current.style.translate = `${pos.current.x}px ${pos.current.y}px`
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [hovered])

  const onMove = (e: React.MouseEvent) => {
    const row = (e.target as HTMLElement).closest(".project-row")?.getBoundingClientRect()
    if (!row) return
    // Beside the cursor, flipped left near the screen's edge. Just under the
    // row, or over it near the foot of the screen, so the row stays readable.
    const w = 360
    const h = 225
    const x = e.clientX + 28 + w > window.innerWidth ? e.clientX - w - 28 : e.clientX + 28
    const y = row.bottom + 12 + h > window.innerHeight ? row.top - h - 12 : row.bottom + 12
    target.current = { x, y }
  }

  return (
    <div className="w-full">
      <ul className="project-list" onMouseMove={onMove} onMouseLeave={() => setHovered(null)}>
        {PROJECTS.map((p: Project, i) => (
          <li key={p.id}>
            <a
              href={p.href}
              onClick={(e) => onOpen(e, p.href)}
              onMouseEnter={(e) => {
                if (!hovered) {
                  onMove(e)
                  pos.current = { ...target.current }
                }
                setHovered(p.id)
              }}
              onFocus={() => setHovered(null)}
              className="project-row group grid grid-cols-[2.25rem_1fr_auto] items-baseline gap-x-4 py-5 no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground sm:grid-cols-[3rem_minmax(9rem,13rem)_1fr_10rem_5rem_1.5rem] sm:gap-x-6"
            >
              <span className="home-meta tabular-nums">{String(i + 1).padStart(2, "0")}</span>
              <span className="min-w-0">
                <span className="project-title block">{p.title}</span>
                <span className="project-blurb mt-0.5 block sm:hidden">{p.blurb}</span>
              </span>
              <span className="project-blurb hidden sm:block">
                {p.blurb}
              </span>
              <span className="project-blurb hidden sm:block">{fact(p.id, "Company")}</span>
              <span className="home-meta hidden tabular-nums sm:block">{fact(p.id, "Timeline")}</span>
              <ArrowRight className="row-arrow size-4 self-center text-[#7a7a77]" strokeWidth={1.8} aria-hidden />
            </a>
          </li>
        ))}
      </ul>

      {/* Every hero sits in the preview, and only the hovered one shows, so
          moving between rows cross-fades rather than reloading. Portalled to
          the body, so no transformed ancestor can shift its fixed position. */}
      {canHover &&
        createPortal(
      <div ref={preview} className={`list-preview case-media ${hovered ? "is-on" : ""}`} aria-hidden inert>
        {PROJECTS.map((p) => (
          <div key={p.id} className={`list-preview-slide ${hovered === p.id ? "is-active" : ""}`}>
            {p.preview ?? p.hero}
          </div>
        ))}
      </div>,
      document.body,
      )}
    </div>
  )
}

export function Home({ onOpen }: { onOpen: OpenProject }) {
  const [mode] = useMode()

  return (
    <main
      className={`view-in flex flex-1 flex-col items-center pb-24 ${
        mode === "carousel" ? "home-fit px-4 sm:px-5 sm:pb-5" : mode === "grid" ? "px-4 sm:px-20 sm:pb-5 lg:pb-[4.5rem]" : "px-4 sm:px-20"
      }`}
    >
      <h1 className="sr-only">Kennedy MacGregor, senior product designer: selected work</h1>
      {/* The carousel and grid span the window, their controls at its
          edges; the list keeps to the header's width. */}
      <div key={mode} className={`view-in flex w-full flex-1 flex-col ${mode === "list" ? "max-w-[64rem]" : ""}`}>
        {mode === "carousel" ? (
          <ProjectStage onOpen={onOpen} />
        ) : (
          <div className={`flex w-full flex-col ${mode === "grid" ? "flex-1 justify-center pt-2" : "pt-8 sm:pt-10"}`}>
            {mode === "grid" ? <ProjectGrid onOpen={onOpen} /> : <ProjectList onOpen={onOpen} />}
          </div>
        )}
      </div>
    </main>
  )
}
