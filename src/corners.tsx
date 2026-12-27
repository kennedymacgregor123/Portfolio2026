import { useEffect, useRef, useState, useSyncExternalStore } from "react"
import { createPortal } from "react-dom"
import { ArrowUpRight, Moon, Sun } from "lucide-react"

import { EMAIL } from "./about"
import { formatTemp, useWeather, type Weather } from "./weather"
import { WeatherSky } from "./weather-sky"

type Theme = "light" | "dark"

const THEME_KEY = "theme"
const ZONE = "America/Toronto" // Montréal keeps Toronto's clock.

/** The saved choice, or the system's when there is none. */
function startTheme(): Theme {
  const saved = localStorage.getItem(THEME_KEY)
  if (saved === "light" || saved === "dark") return saved
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"
}

/* The theme and the weather sky are small shared stores, so the
   home page's top row and a project page's corners can both hold the
   toggle and the clock. */
let theme: Theme = startTheme()
let sky = false
const listeners = new Set<() => void>()
function subscribe(fn: () => void) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}
const notify = () => listeners.forEach((fn) => fn())

export function useTheme() {
  const current = useSyncExternalStore(subscribe, () => theme)
  useEffect(() => {
    document.documentElement.dataset.theme = current
  }, [current])
  const choose = (next: Theme) => {
    localStorage.setItem(THEME_KEY, next)
    theme = next
    notify()
  }
  return [current, choose] as const
}

/** Lights the sky behind the page while the clock is hovered. */
export function setSky(on: boolean) {
  sky = on
  notify()
}
function useSky() {
  return useSyncExternalStore(subscribe, () => sky)
}

let BASE: number | undefined

/** Montréal's time now, as 24-hour HH:MM, and as a full ISO 8601 stamp with its offset. */
function montreal(now: Date) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: ZONE,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
      timeZoneName: "longOffset",
    })
      .formatToParts(now)
      .map((p) => [p.type, p.value]),
  )
  const offset = (parts.timeZoneName ?? "GMT-05:00").replace("GMT", "").replace("−", "-") || "+00:00"
  const [, sign, oh, om] = /([+-])(\d{2}):(\d{2})/.exec(offset) ?? ["", "-", "05", "00"]
  const offsetMin = (sign === "-" ? -1 : 1) * (Number(oh) * 60 + Number(om))
  // Seconds on Montréal's clock since the last 12 o'clock before the page
  // opened: small enough to rotate precisely, and only ever counting up, so
  // the hands keep turning forward past noon and midnight.
  const total = Math.floor(now.getTime() / 1000) + offsetMin * 60
  BASE ??= total - (total % 43_200)
  const seconds = total - BASE
  return {
    seconds,
    hm: `${parts.hour}:${parts.minute}`,
    iso: `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}${offset}`,
  }
}

function useMontreal() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    // Tick on each new second, then every second after.
    let id = 0
    const first = window.setTimeout(() => {
      setNow(new Date())
      id = window.setInterval(() => setNow(new Date()), 1000)
    }, 1000 - (Date.now() % 1000))
    return () => {
      window.clearTimeout(first)
      window.clearInterval(id)
    }
  }, [])
  return montreal(now)
}

/**
 * A small watch face set to Montréal: a solid dial with twelve marks, the
 * quarters longer, and slim hands that stop short of the marks so nothing
 * crowds at this size. A hairline red seconds hand ticks round.
 */
function ClockFace({ seconds }: { seconds: number }) {
  return (
    <svg viewBox="0 0 20 20" className="corner-face" aria-hidden>
      <circle cx="10" cy="10" r="9.25" className="corner-face-dial" />
      {Array.from({ length: 12 }, (_, i) => (
        <line
          key={i}
          x1="10"
          y1="2"
          x2="10"
          y2={i % 3 ? 2.7 : 3.4}
          className={i % 3 ? "corner-face-mark" : "corner-face-mark is-quarter"}
          transform={`rotate(${i * 30} 10 10)`}
        />
      ))}
      <line x1="10" y1="10" x2="10" y2="6.2" className="corner-hand corner-hand-h" style={{ rotate: `${seconds / 120}deg` }} />
      <line x1="10" y1="10" x2="10" y2="4.3" className="corner-hand corner-hand-m" style={{ rotate: `${seconds / 10}deg` }} />
      <line x1="10" y1="10" x2="10" y2="3.9" className="corner-hand corner-hand-s" style={{ rotate: `${seconds * 6}deg` }} />
      <circle cx="10" cy="10" r="0.75" className="corner-face-pin" />
    </svg>
  )
}

/**
 * The time, and on hover the pill opens to show the weather. It never says where.
 * On a touch screen a tap opens it, and a tap anywhere closes it.
 */
export function Clock({ weather, onHover }: { weather: Weather | null; onHover: (on: boolean) => void }) {
  const { seconds, hm, iso } = useMontreal()
  const [open, setOpen] = useState(false)
  const show = (on: boolean) => {
    setOpen(on)
    onHover(on)
  }
  const ref = useRef<HTMLSpanElement>(null)
  // Leaving the page with it open shouldn't leave the weather behind.
  useEffect(() => () => setSky(false), [])
  useEffect(() => {
    if (!open) return
    const away = (e: PointerEvent) => {
      if (e.pointerType === "mouse" || ref.current?.contains(e.target as Node)) return
      setOpen(false)
      setSky(false)
    }
    document.addEventListener("pointerdown", away)
    return () => document.removeEventListener("pointerdown", away)
  }, [open])
  return (
    <span
      ref={ref}
      className={`corner-pill corner-clock float-glass ${open ? "is-open" : ""}`}
      onPointerEnter={(e) => e.pointerType === "mouse" && show(true)}
      onPointerLeave={(e) => e.pointerType === "mouse" && show(false)}
      onPointerUp={(e) => e.pointerType !== "mouse" && show(!open)}
    >
      <ClockFace seconds={seconds} />
      <time dateTime={iso} className="corner-time">
        {hm}
      </time>
      <span className="corner-city" aria-hidden>
        <span>
          {weather && (
            <span className="corner-weather">
              {formatTemp(weather.tempC)} {weather.label.toLowerCase()}
            </span>
          )}
        </span>
      </span>
    </span>
  )
}

/**
 * Light and dark side by side, the current one filled, like the view switch.
 * With `named`, each half also says its name, for the phone's menu.
 */
export function ThemeToggle({
  theme,
  onChange,
  named = false,
}: {
  theme: Theme
  onChange: (t: Theme) => void
  named?: boolean
}) {
  const options = [
    { id: "light", label: "Light mode", name: "Light", Icon: Sun },
    { id: "dark", label: "Dark mode", name: "Dark", Icon: Moon },
  ] as const
  return (
    <div
      role="radiogroup"
      aria-label="Colour theme"
      data-value={theme}
      className={`theme-switch mode-switch flex gap-0.5 rounded-full ${named ? "is-named" : "float-glass"}`}
      onKeyDown={(e) => {
        if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) return
        e.preventDefault()
        e.stopPropagation()
        const next: Theme = theme === "dark" ? "light" : "dark"
        onChange(next)
        ;(e.currentTarget.querySelector(`[data-theme-id="${next}"]`) as HTMLElement | null)?.focus()
      }}
    >
      {options.map(({ id, label, name, Icon }) => {
        const on = theme === id
        return (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={label}
            title={label}
            tabIndex={on ? 0 : -1}
            data-theme-id={id}
            onClick={() => onChange(id)}
            className={`mode-option ${on ? "is-active" : ""}`}
          >
            <Icon className="size-[15px]" strokeWidth={1.8} aria-hidden>
              {/* Two stars that come out beside the moon on hover. */}
              {id === "dark" && (
                <>
                  <path className="theme-star" d="M16.6 2.8 17.6 5.8 20.6 6.8 17.6 7.8 16.6 10.8 15.6 7.8 12.6 6.8 15.6 5.8Z" />
                  <circle className="theme-star" cx="21.6" cy="2.4" r="1.2" />
                </>
              )}
            </Icon>
            {named && <span>{name}</span>}
          </button>
        )
      })}
    </div>
  )
}

function Copyright() {
  return (
    <span className="corner-pill float-glass">
      <span className="corner-dim">©</span> {new Date().getFullYear()} Kennedy MacGregor
    </span>
  )
}

function SayHello() {
  return (
    <a href={`mailto:${EMAIL}`} className="corner-pill corner-link float-glass">
      Say hello
      <ArrowUpRight className="corner-arrow size-3.5" strokeWidth={1.8} aria-hidden />
    </a>
  )
}

/** The weather alone, over the whole window, for pages with the top row. */
export function WeatherLayer() {
  const [theme] = useTheme()
  const weather = useWeather()
  return createPortal(<WeatherSky weather={weather} on={useSky()} theme={theme} />, document.body)
}

/**
 * On a project page, four small things floating in the window's corners, in the header's glass:
 * Montréal's time top left, light and dark top right, the copyright bottom
 * left and a way to say hello bottom right, on desktop only. Where the
 * window is too narrow to leave room beside the header, the top two drop
 * down to join the bottom pair. Portalled to the body
 * so no transformed ancestor unpins them.
 */
export function Corners() {
  const [theme, choose] = useTheme()
  const weather = useWeather()
  const sky = useSky()
  return createPortal(
    <div className="corners">
      <WeatherSky weather={weather} on={sky} theme={theme} />
      <div className="corner corner-tl">
        <Clock weather={weather} onHover={setSky} />
      </div>
      <div className="corner corner-tr">
        <ThemeToggle theme={theme} onChange={choose} />
      </div>
      <div className="corner corner-bl">
        <span className="corner-moved">
          <Clock weather={weather} onHover={setSky} />
        </span>
        <span className="corner-extra">
          <Copyright />
        </span>
      </div>
      <div className="corner corner-br">
        <span className="corner-extra">
          <SayHello />
        </span>
        <span className="corner-moved">
          <ThemeToggle theme={theme} onChange={choose} />
        </span>
      </div>
    </div>,
    document.body,
  )
}
