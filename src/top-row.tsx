/*
 * The top row on every page: one slim line of small glass
 * pills. The name and Montréal's clock on the left, the tabs centred, the
 * view switch and the theme on the right. On phones the tabs and the theme
 * fold into a menu, and the clock and the view switch go: Work is always the
 * grid there.
 */
import { useEffect, useRef, useState } from "react"

import "./top-row.css"

import { Clock, setSky, ThemeToggle, useTheme } from "./corners"
import { ModeSwitch, useMode } from "./home"
import { HOME_START } from "./project-stage"
import { useWeather } from "./weather"

const NAME = "Kennedy MacGregor"
const ROLE = "Product designer"

/**
 * A hand drawn in pen, for the name's easter egg: an open palm and two
 * little motion marks, roughened by a turbulence filter so the lines wobble
 * like ink. It draws itself in, then waves.
 */
function WavingHand() {
  return (
    <svg viewBox="0 0 30 26" className="h-[19px] w-auto overflow-visible" fill="none">
      <defs>
        <filter id="pen-wobble" x="-10%" y="-10%" width="120%" height="120%">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="3" />
          <feDisplacementMap in="SourceGraphic" scale="0.9" />
        </filter>
      </defs>
      <g
        filter="url(#pen-wobble)"
        stroke="#1d1d1b"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <g className="hand-palm">
          {/* Fingers, then the palm and thumb, each a stroke of the pen. */}
          <path className="hand-ink" pathLength={1} d="M18.2 11.4 V6.4 a1.9 1.9 0 0 0 -3.8 0" />
          <path className="hand-ink" pathLength={1} d="M14.4 10.2 V4.3 a1.9 1.9 0 0 0 -3.8 0 v1.9" />
          <path className="hand-ink" pathLength={1} d="M10.6 10.6 V6.3 a1.9 1.9 0 0 0 -3.8 0 v7.8" />
          <path
            className="hand-ink"
            pathLength={1}
            d="M18.2 8.4 a1.9 1.9 0 1 1 3.8 0 v5.8 a7.8 7.8 0 0 1 -7.8 7.8 h-1.9 c-2.7 0 -4.4 -0.8 -5.8 -2.3 l-3.5 -3.5 a1.9 1.9 0 0 1 2.7 -2.7 l1.1 1.2"
          />
        </g>
        {/* Motion marks off the fingertips. */}
        <path className="hand-ink hand-mark" pathLength={1} d="M24.6 4.2 c1.4 0.9 2.3 2.2 2.6 3.8" />
        <path className="hand-ink hand-mark" pathLength={1} d="M25 1 c2.2 1.3 3.6 3.3 4 5.8" />
      </g>
    </svg>
  )
}

/** Two taps closer together than this are a double tap. */
const DOUBLE_TAP_MS = 350

/**
 * The name and role, with a small card under them saying who this is. Hovering or
 * tabbing to the name opens the card, and a click goes home to Work. On a
 * phone or any touch screen a tap opens and closes the card instead, and two
 * quick taps go home.
 */
function Name({ onHome, onDoubleTap }: { onHome: () => void; onDoubleTap: () => void }) {
  const [open, setOpen] = useState(false)
  /* Opened by a tap: a layer behind the card then catches the tap that closes
     it, so it doesn't also open the project underneath. */
  const [tapped, setTapped] = useState(false)
  const spot = useRef<HTMLDivElement>(null)
  /* When the last tap landed, and what pressed the name: some browsers leave
     the pointer's type off the click itself. */
  const lastTap = useRef(-Infinity)
  const pressedBy = useRef("")
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false)
    const onDown = (e: PointerEvent) => {
      if (!spot.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener("keydown", onKey)
    document.addEventListener("pointerdown", onDown)
    return () => {
      document.removeEventListener("keydown", onKey)
      document.removeEventListener("pointerdown", onDown)
    }
  }, [open])
  const phone = () => window.matchMedia("(max-width: 639px)").matches
  const hovers = (e: React.PointerEvent) => e.pointerType === "mouse" && !phone()
  return (
    <div
      ref={spot}
      className={`name-spot ${open ? "is-open" : ""}`}
      onPointerEnter={(e) => {
        if (!hovers(e)) return
        setTapped(false)
        setOpen(true)
      }}
      onPointerLeave={(e) => hovers(e) && setOpen(false)}
    >
      {open && tapped && <div className="name-card-away" onClick={() => setOpen(false)} />}
      <a
        href="#"
        onFocus={(e) => e.currentTarget.matches(":focus-visible") && setOpen(true)}
        onBlur={() => !tapped && setOpen(false)}
        onPointerDown={(e) => {
          pressedBy.current = e.pointerType
        }}
        onClick={(e) => {
          e.preventDefault()
          // A key press has no pointer, and always goes home.
          const pointer = (e.nativeEvent as PointerEvent).pointerType || (e.detail ? pressedBy.current : "")
          if (pointer && (pointer === "touch" || phone())) {
            /* The first tap acts at once rather than waiting to see if a
               second follows; the second then closes the card and goes home. */
            const double = e.timeStamp - lastTap.current < DOUBLE_TAP_MS
            lastTap.current = double ? -Infinity : e.timeStamp
            setTapped(true)
            setOpen(!double && !open)
            if (double) onDoubleTap()
          } else onHome()
        }}
        className="top-name site-name float-glass"
        aria-label={`${NAME}, ${ROLE.toLowerCase()}`}
        aria-describedby="name-card-text"
      >
        {/* A little easter egg: on hover the letters hop in a wave, left to
            right, and a hand in the card waves hello. */}
        <span aria-hidden className="name-wave">
          {[...NAME].map((ch, i) => (
            <span key={i} className="name-ch" style={{ "--i": i } as React.CSSProperties}>
              {ch === " " ? "\u00a0" : ch}
            </span>
          ))}
        </span>
        <span aria-hidden className="top-role">{ROLE}</span>
      </a>
      <div className="name-card">
        <span aria-hidden className="name-card-hand">
          <WavingHand />
        </span>
        <p id="name-card-text">
          Senior product designer specializing in AI features for <span className="whitespace-nowrap">data-heavy</span> products.
        </p>
      </div>
    </div>
  )
}

export type Tab = "work" | "about" | "writing"
const TABS: { value: Tab; label: string }[] = [
  { value: "work", label: "Work" },
  { value: "about", label: "About" },
  { value: "writing", label: "Writing" },
]

/** "page" on the tab's own page; "true" inside a project, which sits under Work. */
type Current = "page" | "true"

function Tabs({ tab, current, onTab }: { tab: Tab; current: Current; onTab: (t: Tab) => void }) {
  return (
    <nav aria-label="Page" className="top-tabs float-glass">
      {TABS.map((t, i) => {
        const on = t.value === tab
        return (
          <button
            key={t.value}
            type="button"
            aria-current={on ? current : undefined}
            data-tab={t.value}
            onClick={() => onTab(t.value)}
            onKeyDown={(e) => {
              // Left and right move between the tabs, not the carousel.
              if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return
              e.preventDefault()
              e.stopPropagation()
              const next = TABS[(i + (e.key === "ArrowRight" ? 1 : TABS.length - 1)) % TABS.length]!
              ;(e.currentTarget.parentElement?.querySelector(`[data-tab="${next.value}"]`) as HTMLElement | null)?.focus()
            }}
            className={on ? "is-on" : ""}
          >
            {t.label}
          </button>
        )
      })}
    </nav>
  )
}

/**
 * The phone's menu: the tabs as a list, then the theme. A tap outside,
 * Escape or picking a page closes it; the theme leaves it open, so the
 * change can be seen behind it.
 */
function PhoneMenu({ tab, current, onTab, children }: { tab: Tab; current: Current; onTab: (t: Tab) => void; children: React.ReactNode }) {
  const [open, setOpen] = useState(false)
  const button = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return
      setOpen(false)
      button.current?.focus()
    }
    // Growing past phone width puts the full row back.
    const wide = window.matchMedia("(min-width: 640px)")
    const onWide = () => wide.matches && setOpen(false)
    document.addEventListener("keydown", onKey)
    wide.addEventListener("change", onWide)
    return () => {
      document.removeEventListener("keydown", onKey)
      wide.removeEventListener("change", onWide)
    }
  }, [open])
  return (
    <div className={`top-menu ${open ? "is-open" : ""}`}>
      {/* Catches the tap that closes the menu, so it doesn't open a project. */}
      {open && <div className="top-menu-away" onClick={() => setOpen(false)} />}
      <button
        ref={button}
        type="button"
        aria-label={open ? "Close menu" : "Open menu"}
        aria-expanded={open}
        aria-controls="top-menu-sheet"
        onClick={() => setOpen(!open)}
        className="top-menu-button float-glass"
      >
        <span aria-hidden />
        <span aria-hidden />
      </button>
      <div id="top-menu-sheet" className="top-menu-sheet" inert={!open || undefined}>
        <nav aria-label="Page">
          {TABS.map((t) => (
            <button
              key={t.value}
              type="button"
              aria-current={t.value === tab ? current : undefined}
              onClick={() => {
                setOpen(false)
                onTab(t.value)
              }}
              className={t.value === tab ? "is-on" : ""}
            >
              {t.label}
            </button>
          ))}
        </nav>
        <div className="top-menu-foot">{children}</div>
      </div>
    </div>
  )
}

export function TopRow({ tab, inProject = false, onTab }: { tab: Tab; inProject?: boolean; onTab: (t: Tab) => void }) {
  const [theme, chooseTheme] = useTheme()
  const [mode, chooseMode] = useMode()
  const weather = useWeather()
  const work = tab === "work" && !inProject
  const current: Current = inProject ? "true" : "page"
  /* Home, or back to its start when already there: the top of the page, and
     the carousel's first project. */
  const goToStart = () => {
    if (!work) return onTab("work")
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" })
    window.dispatchEvent(new Event(HOME_START))
  }
  return (
    <>
      <header className="top-row">
        <div className="top-row-start">
          <Name onHome={() => onTab("work")} onDoubleTap={goToStart} />
        </div>
        <Tabs tab={tab} current={current} onTab={onTab} />
        <div className="top-row-end">
          {/* Only the home page has views; elsewhere the switch keeps its place, unseen. */}
          <div className={`top-modes ${work ? "" : "is-away"}`} aria-hidden={!work || undefined} inert={!work || undefined}>
            <ModeSwitch mode={mode} onChange={chooseMode} />
          </div>
          <ThemeToggle theme={theme} onChange={chooseTheme} />
        </div>
        <PhoneMenu tab={tab} current={current} onTab={onTab}>
          <ThemeToggle theme={theme} onChange={chooseTheme} named />
        </PhoneMenu>
      </header>
      {/* The clock floats in a layer of its own, above the weather, which
          covers the row and everything else. An unseen copy of the name and
          role holds its place beside the real one. */}
      <div className="top-clock">
        <span className="top-name float-glass" aria-hidden>
          {NAME}
          <span className="top-role">{ROLE}</span>
        </span>
        <Clock weather={weather} onHover={setSky} />
      </div>
    </>
  )
}
