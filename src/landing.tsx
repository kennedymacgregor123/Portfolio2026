import { useEffect, useLayoutEffect, useState } from "react"

import { About } from "./about"
import { Articles } from "./articles"
import { CaseStudyPage } from "./case-study"
import { WeatherLayer } from "./corners"
import { Home } from "./home"
import { CASE_STUDIES, nextProject } from "./projects"
import { TopRow, type Tab } from "./top-row"

/** What the URL hash shows: the home page, About, Writing, or a project's page. */
type Page = { kind: "work" } | { kind: "about" } | { kind: "writing" } | { kind: "case"; id: string }

/** The home page's title, as index.html gives it. */
const SITE_TITLE = "Kennedy MacGregor — Senior Product Designer"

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
  // The browser tab names the page.
  const name = page.kind === "about" ? "About" : page.kind === "writing" ? "Writing" : page.kind === "case" ? CASE_STUDIES[page.id]!.title : ""
  useEffect(() => {
    document.title = name ? `${name} — Kennedy MacGregor` : SITE_TITLE
  }, [name])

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

  /* Every page shares a slim row of small pills over one rounded grey
     panel. The panel's CSS keys off data-layout, which the badge-builder
     prototypes, with pages of their own, never set. */
  useLayoutEffect(() => {
    document.documentElement.dataset.layout = "panel"
    return () => void delete document.documentElement.dataset.layout
  }, [])
  const changeTab = (next: Tab) => {
    if (next === page.kind) return
    window.location.hash = next === "work" ? "" : next
    setPage({ kind: next })
  }
  return (
    <div className="flex min-h-screen flex-col overflow-x-clip bg-[var(--page)] font-sans text-foreground">
      {/* A project counts as Work in the tabs. */}
      <TopRow tab={page.kind === "case" ? "work" : page.kind} inProject={page.kind === "case"} onTab={changeTab} />
      <div className="panel-surface flex flex-1 flex-col">
        {page.kind === "about" ? (
          <About />
        ) : page.kind === "writing" ? (
          <Articles />
        ) : page.kind === "case" ? (
          <CaseStudyPage key={page.id} study={CASE_STUDIES[page.id]!} next={nextProject(page.id)} onBack={() => changeTab("work")} />
        ) : (
          <Home onOpen={openProject} />
        )}
      </div>
      <WeatherLayer />
    </div>
  )
}
