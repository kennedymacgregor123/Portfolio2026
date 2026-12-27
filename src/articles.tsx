import "./articles.css"

/**
 * The Writing tab: articles about the work, one card per piece. Each card has a
 * picture of what the piece is about and links out to where it was published.
 */
type Article = {
  /** One entry per line. */
  title: string[]
  /** What it covers, in my own words rather than the article's. */
  text: string
  publication: string
  /** ISO 8601. */
  date: string
  href: string
  art: React.ReactNode
}

const ARTICLES: Article[] = [
  {
    title: ["We Killed Figma Twice.", "The Second Time It Stuck."],
    text: "How Vasco’s design team went from drawing in Figma to prototyping in code, and what that changed for the engineers building from it.",
    publication: "Vasco Engineering",
    date: "2026-11-09",
    href: "https://engineering.vasco.app/articles/we-killed-figma-twice/",
    art: <CanvasToCode />,
  },
]

export function Articles() {
  return (
    <main className="about-page view-in flex flex-1 justify-center px-7 sm:px-6">
      <div className="w-full max-w-[38rem]">
        <h1 className="sr-only">Writing</h1>
        <ul className="flex flex-col gap-5">
          {ARTICLES.map((a) => (
            <li key={a.href}>
              <a href={a.href} target="_blank" rel="noreferrer" className="article-card feed-card group">
                {a.art}
                <div className="article-body">
                  <div className="flex items-start justify-between gap-4">
                    <h2 className="article-title">
                      {a.title.map((line) => (
                        <span key={line}>{line} </span>
                      ))}
                    </h2>
                    <ArrowOut />
                  </div>
                  <p className="about-text mt-2.5">{a.text}</p>
                  <p className="project-blurb mt-4 flex items-baseline justify-between gap-4">
                    <cite className="not-italic">{a.publication}</cite>
                    <time dateTime={a.date}>{a.date}</time>
                  </p>
                </div>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </main>
  )
}

/** Signups by day, as a share of the best one, each in its shade of a green
    scale: the more signups, the deeper the green. */
const WEEK: [day: string, height: number, shade: string][] = [
  ["M", 42, "#d3e9db"],
  ["T", 58, "#a3cfb4"],
  ["W", 50, "#bcddc8"],
  ["T", 72, "#6fb18a"],
  ["F", 100, "#2f7d53"],
  ["S", 64, "#8ac2a0"],
  ["S", 54, "#b0d6be"],
]

/** The component's two files, open side by side in the editor. */
const STYLES = `.card {
  width: 244px;
  padding: 18px;
  border-radius: 14px;
  background: white;
}

.bar {
  flex: 1;
  border-radius: 4px;
  background: var(--shade);
}

.bar + .bar {
  margin-left: 7px;
}`

const MARKUP = `import { Bars, Card, Stat, Trend } from "@/ui"

export function Signups({ week }) {
  const total = sum(week)

  return (
    <Card className="card">
      <Stat label="New signups">
        {total.toLocaleString()}
      </Stat>
      <Trend value={change(week)} />
      <Bars data={week} scale="green" />
    </Card>
  )
}`

/** Enough syntax colouring for the two files above. */
const TOKENS: [kind: string, pattern: RegExp][] = [
  ["str", /^"[^"]*"/],
  ["key", /^(?:import|from|export|function|const|return)\b/],
  ["tag", /^\.[a-z]+(?=[\s.{+])/],
  ["prop", /^[a-zA-Z-]+(?=[=:])/],
  ["num", /^\d+(?:px)?/],
  ["fn", /^[a-zA-Z]\w*(?=\()/],
]

function colour(line: string) {
  const out: React.ReactNode[] = []
  let plain = ""
  let i = 0
  while (i < line.length) {
    const rest = line.slice(i)
    // A tag's name is only a tag right after its bracket.
    const inTag = /<\/?$/.test(line.slice(0, i))
    const hit = TOKENS.map(([kind, re]) => {
      const m = kind === "tag" && inTag ? /^[A-Z]\w*/.exec(rest) : re.exec(rest)
      return m && ([kind, m[0]] as const)
    }).find(Boolean)
    // Words are taken whole, so a match can't start halfway through one.
    const text = hit ? hit[1] : (/^\w+/.exec(rest)?.[0] ?? line.charAt(i))
    if (hit) {
      out.push(plain, <span key={i} className={`c-${hit[0]}`}>{text}</span>)
      plain = ""
    } else plain += text
    i += text.length
  }
  return [...out, plain]
}

function EditorPane({ code, active }: { code: string; active: number }) {
  return (
    <div className="editor-pane">
      <ol className="editor-lines">
        {code.split("\n").map((line, i) => (
          <li key={i} className={i + 1 === active ? "is-active" : undefined}>
            {colour(line)}
          </li>
        ))}
      </ol>
    </div>
  )
}

/** The little component's insides, shared by both of its versions: a week of
    signups, with the total, how it's trending and each day's bar. */
function Parts() {
  return (
    <>
      <span className="u-label">New signups</span>
      <span className="u-total">1,284</span>
      <span className="u-trend">↑ 12%</span>
      <span className="u-bars">
        {WEEK.map(([day, h, shade], i) => (
          <span key={i} className={h === 100 ? "is-best" : undefined}>
            <i style={{ height: `${h}%`, "--shade": shade } as React.CSSProperties} />
            <small>{day}</small>
          </span>
        ))}
      </span>
    </>
  )
}

/** One component, drawn on a canvas and then running in code. */
function CanvasToCode() {
  return (
    <div className="article-art" aria-hidden>
      <div className="article-layer article-canvas">
        <div className="article-ui is-drawn">
          <Parts />
          <span className="u-handle" style={{ left: -5, top: -5 }} />
          <span className="u-handle" style={{ right: -5, top: -5 }} />
          <span className="u-handle" style={{ left: -5, bottom: -5 }} />
          <span className="u-handle" style={{ right: -5, bottom: -5 }} />
          <span className="u-size">244 × 156</span>
        </div>
      </div>
      <div className="article-layer article-code">
        <div className="editor">
          <EditorPane code={STYLES} active={11} />
          <EditorPane code={MARKUP} active={12} />
        </div>
        <div className="article-ui is-live">
          <Parts />
        </div>
      </div>
      <span className="article-edge" />
    </div>
  )
}

/** Says the link leaves the site. */
function ArrowOut() {
  return (
    <svg
      viewBox="0 0 16 16"
      className="project-blurb mt-1.5 size-[18px] shrink-0 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 motion-reduce:transition-none"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M4.5 11.5l7-7M5.5 4.5h6v6" />
    </svg>
  )
}
