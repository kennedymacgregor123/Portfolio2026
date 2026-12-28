import { ARTIFACTS_CASE } from "./artifacts-case"
import type { CaseStudy } from "./case-study"
import { CITATIONS_CASE } from "./citations-case"
import { CitationsHero } from "./citations-hero"
import { PLANNED_CASE, PlannedHero } from "./planned-case"
import { ReportUIHero } from "./reportui-hero"

/** Projects with a page of their own, by the id their link points at. */
export const CASE_STUDIES: Record<string, CaseStudy> = {
  citations: CITATIONS_CASE,
  artifacts: ARTIFACTS_CASE,
  "planned-badges": PLANNED_CASE,
}

export type Project = {
  id: string
  title: string
  blurb: string
  /** Where clicking the hero goes. */
  href: string
  hero: React.ReactNode
  /** The hero drawn small, for the next-project tile, where it differs. */
  preview?: React.ReactNode
}

export const PROJECTS: Project[] = [
  {
    id: "artifacts",
    title: "Artifacts",
    blurb:
      "Recurring reports that keep the same shape every time, built from templates people can customize and share.",
    href: "#artifacts",
    hero: <ReportUIHero />,
  },
  {
    id: "citations",
    title: "Citations",
    blurb:
      "Citation cards that show where every number, quote, and derived figure in a report came from.",
    href: "#citations",
    hero: <CitationsHero />,
    preview: <CitationsHero compact />,
  },
  {
    id: "planned-badges",
    title: "Planned Badges",
    blurb: "A concept for Planned, where on-brand event badges are drafted before you ask.",
    href: "#planned-badges",
    hero: <PlannedHero />,
  },
]

/** One of a project's facts (Company, Role, Team, Timeline), from its case study. */
export function fact(id: string, label: string) {
  return CASE_STUDIES[id]?.facts.find((f) => f.label === label)?.value
}

/** The project after this one, wrapping round: what a case study's foot links on to. */
export function nextProject(id: string) {
  const i = PROJECTS.findIndex((p) => p.id === id)
  if (i < 0 || PROJECTS.length < 2) return undefined
  const p = PROJECTS[(i + 1) % PROJECTS.length]!
  return { title: p.title, blurb: p.blurb, href: p.href, preview: p.preview ?? p.hero }
}

/** Opens a project's page; given by the Landing so every view can use it. */
export type OpenProject = (e: React.MouseEvent, href: string) => void
