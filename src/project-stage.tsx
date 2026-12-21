import { useCallback, useEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { ChevronDown, ChevronUp } from "lucide-react"

import { PROJECTS, type OpenProject, type Project } from "./projects"

/** How long one change of slide takes. Matches `--stage-ms` in landing.css. */
const STAGE_MS = 550

/**
 * A project's hero drawn tiny for the rail: laid out at a comfortable size,
 * then scaled down, so it reads as a miniature of the real thing.
 */
const THUMB = 46
function Thumb({ project }: { project: Project }) {
  const LAYOUT = 280
  return (
    <span className="stage-thumb-inner" style={{ width: LAYOUT, height: LAYOUT, scale: String(THUMB / LAYOUT) }} aria-hidden inert>
      {project.preview ?? project.hero}
    </span>
  )
}

/** The rail of thumbnails: down the left on wide screens, across on phones. */
function Rail({ index, onPick, horizontal = false }: { index: number; onPick: (i: number) => void; horizontal?: boolean }) {
  return (
    <div role="tablist" aria-label="Projects" aria-orientation={horizontal ? "horizontal" : "vertical"} className={`stage-rail float-glass flex gap-2.5 ${horizontal ? "flex-row justify-center" : "flex-col justify-center"}`}>
      {/* The miniature holds the hero's own buttons, so the tab is a layer
          over it rather than a button around it. */}
      {PROJECTS.map((p, i) => (
        <div key={p.id} className={`stage-thumb ${i === index ? "is-active" : ""} ${horizontal ? "is-horizontal" : ""}`}>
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

function StepButton({ dir, onClick }: { dir: "up" | "down"; onClick: () => void }) {
  const Icon = dir === "up" ? ChevronUp : ChevronDown
  return (
    <button type="button" onClick={onClick} aria-label={dir === "up" ? "Previous project" : "Next project"} className="stage-step">
      <Icon className="size-4" strokeWidth={1.8} aria-hidden />
    </button>
  )
}

/**
 * The projects one at a time, in a single frame that fits the screen. The
 * rail, the up and down buttons, the arrow keys, the scroll wheel over the
 * hero and a sideways swipe all move between them.
 */
export function ProjectStage({ onOpen }: { onOpen: OpenProject }) {
  /* `prev` is the slide leaving while the new one arrives; `dir` is 1 when
     moving down the list (the new slide rises from below), -1 going up. */
  const [{ index, prev, dir }, setSlides] = useState<{ index: number; prev: number | null; dir: 1 | -1 }>({
    index: 0,
    prev: null,
    dir: 1,
  })
  const count = PROJECTS.length
  const clearPrev = useRef<number | undefined>(undefined)
  const goTo = useCallback((next: number, direction: 1 | -1) => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    setSlides((s) => (next === s.index ? s : { index: next, prev: reduced ? null : s.index, dir: direction }))
    window.clearTimeout(clearPrev.current)
    clearPrev.current = window.setTimeout(() => setSlides((s) => ({ ...s, prev: null })), STAGE_MS + 300)
  }, [])
  const step = useCallback((d: 1 | -1) => goTo((index + d + count) % count, d), [goTo, index, count])
  const pick = (i: number) => goTo(i, i > index ? 1 : -1)

  // Arrow keys, unless focus is in a control that uses them itself.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null
      if (el?.closest("input, textarea, [role=radiogroup], nav")) return
      if (e.key === "ArrowUp" || e.key === "ArrowLeft") {
        e.preventDefault()
        step(-1)
      }
      if (e.key === "ArrowDown" || e.key === "ArrowRight") {
        e.preventDefault()
        step(1)
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [step])

  /* The wheel over the hero moves one project per gesture: a flick turns
     once, then it waits for the slide to settle before listening again. */
  const heroRef = useRef<HTMLDivElement>(null)
  const stepRef = useRef(step)
  stepRef.current = step
  useEffect(() => {
    const el = heroRef.current
    if (!el) return
    let locked = 0
    let acc = 0
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || Math.abs(e.deltaY) < Math.abs(e.deltaX)) return
      e.preventDefault()
      const now = performance.now()
      if (now < locked) return
      acc += e.deltaY
      if (Math.abs(acc) > 40) {
        stepRef.current(acc > 0 ? 1 : -1)
        acc = 0
        locked = now + STAGE_MS + 250
      }
    }
    el.addEventListener("wheel", onWheel, { passive: false })
    return () => el.removeEventListener("wheel", onWheel)
  }, [])

  // A sideways swipe on a phone, where up and down scroll the page.
  const swipe = useRef<{ x: number; y: number } | null>(null)
  const onTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0]
    swipe.current = e.touches.length === 1 && t ? { x: t.clientX, y: t.clientY } : null
  }
  const onTouchEnd = (e: React.TouchEvent) => {
    const start = swipe.current
    const t = e.changedTouches[0]
    swipe.current = null
    if (!start || !t) return
    const dx = t.clientX - start.x
    const dy = t.clientY - start.y
    if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy) * 1.5) return
    if (e.cancelable) e.preventDefault()
    step(dx < 0 ? 1 : -1)
  }

  /* Only the rail that shows is mounted: a hidden one would leave its
     miniatures measuring a zero-size box. */
  const [wide, setWide] = useState(() => window.matchMedia("(min-width: 640px)").matches)
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 640px)")
    const on = () => setWide(mq.matches)
    mq.addEventListener("change", on)
    return () => mq.removeEventListener("change", on)
  }, [])

  const project = PROJECTS[index]!

  return (
    <div className="stage-panel flex w-full flex-col">

      <div className="flex min-h-0 flex-1 items-stretch gap-3 pt-2 pb-4 sm:gap-8 sm:pt-5 sm:pb-1">
        {wide && (
          <div className="flex w-[4.25rem] shrink-0 flex-col justify-center">
            <Rail index={index} onPick={pick} />
          </div>
        )}

        <div
          ref={heroRef}
          className={`stage-hero relative aspect-[4/3] min-w-0 flex-1 sm:mx-auto sm:aspect-auto sm:max-w-[60rem] xl:max-w-[70rem] 2xl:max-w-[82rem] ${prev !== null ? "is-moving" : ""}`}
          style={{ touchAction: "pan-y" }}
          onTouchStart={onTouchStart}
          onTouchEnd={onTouchEnd}
          onTouchCancel={() => (swipe.current = null)}
        >
          {(prev === null ? [index] : [prev, index]).map((i) => {
            const p = PROJECTS[i]!
            const leaving = i !== index
            const motion = prev === null ? "" : leaving ? (dir === 1 ? "stage-out-up" : "stage-out-down") : dir === 1 ? "stage-in-up" : "stage-in-down"
            return (
              <div
                key={p.id}
                aria-hidden={leaving || undefined}
                inert={leaving || undefined}
                className={`absolute inset-0 xl:inset-[3%] ${motion}`}
                onAnimationEnd={(e) => {
                  if (leaving && e.target === e.currentTarget) setSlides((s) => (s.prev === i ? { ...s, prev: null } : s))
                }}
              >
                {/* The hero holds its own links, so the project link is laid over it, not wrapped. */}
                <div className="hero-slide relative h-full w-full">
                  {p.hero}
                  <a
                    href={p.href}
                    onClick={(e) => onOpen(e, p.href)}
                    aria-label={`Open ${p.title}`}
                    className="absolute inset-0 rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-foreground"
                  />
                </div>
              </div>
            )
          })}
        </div>

        {/* Room for the controls fixed on the right edge: the view switch
            (from the home page) and, just below it, up and down. Those are
            portalled to the body so they hold the same spot in every view. */}
        {/* As wide as the rail's column, so the hero sits on the window's
            centre line, under the header. */}
        <div className="hidden w-[4.25rem] shrink-0 sm:block" aria-hidden />
        {createPortal(
          <div className="side-steps stage-steps float-glass hidden flex-col sm:flex">
            <StepButton dir="up" onClick={() => step(-1)} />
            <StepButton dir="down" onClick={() => step(1)} />
          </div>,
          document.body,
        )}
      </div>

      {!wide && (
        <div className="flex justify-center pb-5">
          <Rail index={index} onPick={pick} horizontal />
        </div>
      )}

      {/* The caption, centred under the project. Keyed by project, so each
          change fades the new words in. */}
      <div key={project.id} className="stage-caption view-in flex justify-center px-3 text-center sm:px-0 sm:pb-10">
        <a href={project.href} onClick={(e) => onOpen(e, project.href)} className="project-caption block rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-foreground">
          <h2 className="project-title">
            <span className="relative whitespace-nowrap">
              {project.title}
              <svg viewBox="0 0 16 16" className="title-chevron absolute top-1/2 left-full -mt-[5.5px] ml-1 size-3" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="m6 3.5 4.5 4.5L6 12.5" />
              </svg>
            </span>
          </h2>
          <p className="project-blurb mx-auto mt-1 max-w-[34rem] text-balance">{project.blurb}</p>
        </a>
      </div>
    </div>
  )
}
