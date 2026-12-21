import { useEffect, useState } from "react"

/**
 * Montréal's weather right now, from Open-Meteo (free, no key). Only the
 * city's own coordinates are sent. Fetched once when the page opens, so the
 * clock can show it the moment it's hovered, and refreshed every 15 minutes.
 */

export type Sky = "clear" | "partly" | "overcast" | "fog" | "drizzle" | "rain" | "snow" | "storm"

export type Weather = {
  sky: Sky
  /** 0.4 (light) to 1.6 (heavy): how much is falling or drifting. */
  amount: number
  label: string
  tempC: number
  isDay: boolean
  /** Wind, km/h, positive blowing to the right. */
  wind: number
}

const URL_ =
  "https://api.open-meteo.com/v1/forecast?latitude=45.5017&longitude=-73.5673" +
  "&current=temperature_2m,weather_code,is_day,wind_speed_10m,wind_direction_10m&timezone=America%2FToronto"

/** WMO weather codes, as Open-Meteo reports them. */
function read(code: number): { sky: Sky; amount: number; label: string } {
  const t: Record<number, [Sky, number, string]> = {
    0: ["clear", 1, "Clear"],
    1: ["partly", 0.6, "Mostly clear"],
    2: ["partly", 1, "Partly cloudy"],
    3: ["overcast", 1, "Overcast"],
    45: ["fog", 1, "Fog"],
    48: ["fog", 1.2, "Freezing fog"],
    51: ["drizzle", 0.6, "Light drizzle"],
    53: ["drizzle", 1, "Drizzle"],
    55: ["drizzle", 1.4, "Heavy drizzle"],
    56: ["drizzle", 0.8, "Freezing drizzle"],
    57: ["drizzle", 1.3, "Freezing drizzle"],
    61: ["rain", 0.6, "Light rain"],
    63: ["rain", 1, "Rain"],
    65: ["rain", 1.5, "Heavy rain"],
    66: ["rain", 0.8, "Freezing rain"],
    67: ["rain", 1.4, "Freezing rain"],
    71: ["snow", 0.6, "Light snow"],
    73: ["snow", 1, "Snow"],
    75: ["snow", 1.5, "Heavy snow"],
    77: ["snow", 0.7, "Snow grains"],
    80: ["rain", 0.7, "Showers"],
    81: ["rain", 1.1, "Showers"],
    82: ["rain", 1.6, "Heavy showers"],
    85: ["snow", 0.8, "Snow showers"],
    86: ["snow", 1.4, "Heavy snow showers"],
    95: ["storm", 1.2, "Thunderstorm"],
    96: ["storm", 1.3, "Thunderstorm, hail"],
    99: ["storm", 1.5, "Thunderstorm, hail"],
  }
  const [sky, amount, label] = t[code] ?? ["overcast", 1, "Cloudy"]
  return { sky, amount, label }
}

let current: Weather | null = null
let started = false
const listeners = new Set<(w: Weather | null) => void>()

async function load() {
  // A failed fetch tries again in a minute, not at the next 15-minute refresh.
  const retry = () => window.setTimeout(() => void load(), 60_000)
  try {
    const res = await fetch(URL_)
    if (!res.ok) return void retry()
    const j = (await res.json()) as {
      current?: { temperature_2m: number; weather_code: number; is_day: number; wind_speed_10m: number; wind_direction_10m: number }
    }
    const c = j.current
    if (!c) return void retry()
    // Wind direction is where it blows from; a west wind (270°) pushes right.
    const toRight = -Math.sin((c.wind_direction_10m * Math.PI) / 180)
    current = { ...read(c.weather_code), tempC: Math.round(c.temperature_2m), isDay: c.is_day === 1, wind: c.wind_speed_10m * toRight }
  } catch {
    // Offline or blocked: the clock simply says where, as before.
    retry()
  }
  listeners.forEach((f) => f(current))
}

function start() {
  if (started) return
  started = true
  void load()
  window.setInterval(() => void load(), 15 * 60_000)
}

export function useWeather() {
  const [w, setW] = useState<Weather | null>(() => current)
  useEffect(() => {
    start()
    listeners.add(setW)
    return () => void listeners.delete(setW)
  }, [])
  return w
}

/** −4° written with a true minus sign. */
export function formatTemp(c: number) {
  return `${c < 0 ? "−" : ""}${Math.abs(c)}°`
}
