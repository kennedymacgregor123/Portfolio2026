import { useEffect, useLayoutEffect, useState } from "react"

import { About } from "./about"
import { Articles } from "./articles"
import { CaseStudyPage } from "./case-study"
import { Corners, WeatherLayer } from "./corners"
import { Home } from "./home"
import { CASE_STUDIES, nextProject } from "./projects"
import { TopRow, type Tab } from "./top-row"
import { ViewSwitch, type View } from "./view-switch"

/** What the URL hash shows: the home page, About, Writing, or a project's page. */
type Page = { kind: "work" } | { kind: "about" } | { kind: "writing" } | { kind: "case"; id: string }

function pageFromHash(): Page {
  const h = window.location.hash.slice(1)
  if (h === "about") return { kind: "about" }
  // Writing was first published as #articles; links to that still work.
  if (h === "writing" || h === "articles") return { kind: "writing" }
  if (CASE_STUDIES[h]) return { kind: "case", id: h }
  return { kind: "work" }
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

  /* Work, About and Writing share a slim row of small pills over one
     rounded grey panel. Project pages have a header of their own; the
     panel's CSS keys off data-layout so it never reaches them. */
  const panel = page.kind !== "case"
  useLayoutEffect(() => {
    if (panel) document.documentElement.dataset.layout = "panel"
    else delete document.documentElement.dataset.layout
  }, [panel])
  const changeTab = (next: Tab) => {
    if (next === page.kind) return
    window.location.hash = next === "work" ? "" : next
    setPage({ kind: next })
  }
  if (page.kind !== "case") {
    return (
      <div className="flex min-h-screen flex-col overflow-x-clip bg-[var(--page)] font-sans text-foreground">
        <TopRow tab={page.kind} onTab={changeTab} />
        <div className="panel-surface flex flex-1 flex-col">
          {page.kind === "about" ? <About /> : page.kind === "writing" ? <Articles /> : <Home onOpen={openProject} />}
        </div>
        <WeatherLayer />
      </div>
    )
  }

  const study = CASE_STUDIES[page.id]!

  return (
    <div className="flex min-h-screen flex-col overflow-x-clip bg-[var(--page)] font-sans text-foreground">
      {/* A project page's header: a floating white bar holding its title,
          with a chevron back to the home page, and the switch. Its width is
          the Work row's (hero plus arrows), so it lines up with the content. */}
      <div className="header-shelf sticky top-0 z-20 px-4 pt-4 pb-3 sm:pt-5">
      <header className="site-bar mx-auto flex w-full max-w-[64rem] items-center justify-between rounded-[16px] border py-3 pr-3 pl-6">
        {/* Plain at rest; on hover the title takes the switch's grey pill over
            exactly its own padding, so the hover ground is the button. Pulled
            left so that ground sits as far from the bar's edge as the switch
            does from the other. */}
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
        <ViewSwitch view={view} onChange={changeView} />
      </header>
      </div>

      <CaseStudyPage key={page.id} study={study} next={nextProject(page.id)} />
      <Corners />
    </div>
  )
}
