import { useEffect, useLayoutEffect, useState } from "react"

import { About } from "./about"
import { CaseStudyPage } from "./case-study"
import { Corners } from "./corners"
import { Home } from "./home"
import { CASE_STUDIES, nextProject } from "./projects"
import { ViewSwitch, type View } from "./view-switch"

/** What the URL hash shows: the home page, About, or a project's page. */
type Page = { kind: "work" } | { kind: "about" } | { kind: "case"; id: string }

function pageFromHash(): Page {
  const h = window.location.hash.slice(1)
  if (h === "about") return { kind: "about" }
  if (CASE_STUDIES[h]) return { kind: "case", id: h }
  return { kind: "work" }
}

/** Shown top left. */
const NAME = "Kennedy MacGregor"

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

export function Landing() {
  /* Which page shows, kept in the URL hash so #about and #citations can be
     linked to and the browser's back button moves between them. */
  const [page, setPage] = useState<Page>(pageFromHash)
  useEffect(() => {
    const onHash = () => setPage(pageFromHash())
    window.addEventListener("hashchange", onHash)
    return () => window.removeEventListener("hashchange", onHash)
  }, [])
  /* Every new page opens at its top, however it was reached: the switch,
     a project, the next-project tile or the back button. Before paint, so
     the old scroll position never shows on the new page. */
  const pageKey = page.kind === "case" ? `case:${page.id}` : page.kind
  useLayoutEffect(() => {
    window.scrollTo(0, 0)
  }, [pageKey])
  // A project page counts as Work in the switch.
  const view: View = page.kind === "about" ? "about" : "work"
  const changeView = (next: View) => {
    if (next === "about" && page.kind === "about") return
    if (next === "work" && page.kind === "work") return
    window.location.hash = next === "about" ? "about" : ""
    setPage(next === "about" ? { kind: "about" } : { kind: "work" })
  }
  const study = page.kind === "case" ? CASE_STUDIES[page.id] : undefined

  /* Opens a project's page. Set directly rather than left to the hashchange
     listener: when the URL already holds the project's hash (a reload, or a
     page opened before that study existed), no hashchange fires and the
     click would otherwise do nothing. */
  const openProject = (e: React.MouseEvent, href: string) => {
    const id = href.slice(1)
    if (!CASE_STUDIES[id] || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
    e.preventDefault()
    if (window.location.hash !== href) window.location.hash = id
    setPage({ kind: "case", id })
    window.scrollTo(0, 0)
  }

  return (
    <div className="flex min-h-screen flex-col overflow-x-clip bg-[var(--page)] font-sans text-foreground">
      {/* A floating white bar holding the name and the switch. Its width is
          the Work row's (hero plus arrows), so it lines up with the content. */}
      <div className="header-shelf sticky top-0 z-20 px-4 pt-4 pb-3 sm:pt-5">
      <header className="site-bar mx-auto flex w-full max-w-[64rem] items-center justify-between rounded-[16px] border py-3 pr-3 pl-6">
        {study ? (
          /* On a project page the name gives way to the project's title,
             with a chevron back to the home page. Plain at rest; on hover it
             takes the switch's grey pill over exactly its own padding, so the
             hover ground is the button. Pulled left so that ground sits as
             far from the bar's edge as the switch does from the other. */
          <a
            href="#"
            onClick={(e) => {
              e.preventDefault()
              changeView("work")
            }}
            aria-label="Back to all work"
            className="view-switch group -ml-2.5 flex items-center gap-1 rounded-[8px] py-1 pr-2.5 pl-1.5 text-[14px] font-medium tracking-[0.2px] text-[#0f0f0f] transition-colors duration-300 hover:bg-[#e6e6e3] focus-visible:bg-[#e6e6e3] focus-visible:outline-none"
          >
            <svg
              viewBox="0 0 16 16"
              className="relative -top-[1px] size-3.5 text-[#7a7a77] transition-transform duration-200 group-hover:-translate-x-0.5"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden
            >
              <path d="M10 3.5 5.5 8l4.5 4.5" />
            </svg>
            {study.title}
          </a>
        ) : (
          <a
            href="#"
            onClick={(e) => {
              e.preventDefault()
              changeView("work")
            }}
            className="project-title site-name relative inline-flex items-baseline"
            aria-label={NAME}
          >
            {/* A little easter egg: on hover the letters hop in a wave, left
                to right, and a hand pops up beside the name and waves hello. */}
            <span aria-hidden className="name-wave">
              {[...NAME].map((ch, i) => (
                <span key={i} className="name-ch" style={{ "--i": i } as React.CSSProperties}>
                  {ch === " " ? "\u00a0" : ch}
                </span>
              ))}
            </span>
            <span aria-hidden className="name-hand">
              <WavingHand />
            </span>
          </a>
        )}
        <ViewSwitch view={view} onChange={changeView} />
      </header>
      </div>

      {study ? (
        <CaseStudyPage key={page.kind === "case" ? page.id : ""} study={study} next={nextProject(page.kind === "case" ? page.id : "")} />
      ) : page.kind === "about" ? (
        <About />
      ) : (
        <Home onOpen={openProject} />
      )}
      <Corners />
    </div>
  )
}
