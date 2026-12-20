/** The card's palette and spacing. Colours are CSS variables that fall
    back to the light values, so a dark scope can swap them. */

export const INK = "var(--ct-ink, rgb(31,37,45))"
export const MUTED = "var(--ct-muted, rgb(90,100,116))"
export const SUBTLE = "var(--ct-subtle, rgb(151,159,174))"
export const GLYPH = "var(--ct-glyph, rgba(31,37,45,0.72))"
export const HAIRLINE = "var(--ct-hairline, #ecedee)"
export const BORDER = "var(--ct-border, #dadde2)"
export const CARD_EDGE = "var(--ct-edge, rgba(218,221,226,0.6))"
export const HIGHLIGHT = "var(--ct-highlight, #eef0f3)"

export const FONT = '"Inter Variable", Inter, sans-serif'

/** Vertical steps between bands, in px. */
export const SPACE = { pair: 4, tight: 8, band: 14, section: 20 } as const

/** Joins class names, dropping falsy ones. */
export function cx(...parts: (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(" ")
}
