// The words on a piece: what they say, how big they can be in its shape and where they go.
import { demos } from './demos'
import * as Crate from './geometry'
import { state } from './state'
import type { Shape, Thing } from './types'
import { NAMES, SHORT_UNITS, unitOf } from './values'

// Shrikhand is never set smaller than this, px.
export const LEAST_DISPLAY = 28, LEAST_TITLE = 20

// A setting's value is never smaller than this, however flat its piece, px.
const LEAST_VALUE = 19

export const ruler = document.body.appendChild(Object.assign(document.createElement('span'), { className: 'ruler' }))
const sizes = new Map<string, { w: number; h: number }>()
// The size of a text in one of the faces, at 100 px.
export function measure(text: string, face: string): { w: number; h: number } {
  const key = `${face}|${text}`
  if (!sizes.has(key)) {
    const word = Object.assign(document.createElement('span'), { className: `ink ${face}`, textContent: text })
    ruler.replaceChildren(word)
    sizes.set(key, { w: word.offsetWidth, h: word.offsetHeight })
  }
  return sizes.get(key)
}

/** What a thing says: its big text and the face for it, the small text and the room kept for that, and what a line too long to read drops to. */
interface Said {
  big: string
  face: string
  small: string
  room: number
  short?: string | null
}

// What a thing says: its big text, the small text under it and the room kept for that.
function words(t: Thing, line: boolean): Said {
  if (t.knob) {
    const { setting, piece } = t
    const value = piece.values[setting.name], unit = unitOf(setting)
    return { big: line ? `${setting.name}:\n${value}` : String(NAMES[value] ?? value), face: line ? 'line' : '', small: line ? '' : setting.name + (unit && ` (${SHORT_UNITS[unit] ?? unit})`), room: line ? 0 : 24 }
  }
  const open = state.open == t
  const big = t.showing ?? (line ? (t.def.name == 'call' ? "play([{ type:\n'call', fn }])" : t.def.kind == 'fired' ? `juice-click=\n"${t.def.name}"` : `juice-${t.def.name}`) : t.def.name)
  return { big, face: line && !t.showing ? 'line' : '', small: open ? (t.note ?? (t.def.kind == 'fired' ? 'Press it' : '')) : '', room: open ? 62 + (t.room ?? 0) : 0, short: line && t.def.kind == 'fired' && t.def.name != 'call' ? `"${t.def.name}"` : null }
}

// Puts the words on a thing when they change. The big ones are left alone while only the small ones change, since
// a juice may be playing on them.
export function label(t: Thing): Said {
  const line = t.lined
  const say = words(t, line)
  const key = `${say.big}|${say.face}|${say.short}`
  if (t.said != key) {
    t.said = key
    t.ink.textContent = say.big
    t.short = false
  }
  if (t.say?.small != say.small) t.small.textContent = say.small
  return (t.say = say)
}

// A piece narrower than this may not hold its note, and how far past the piece's sides a note may be, px.
const SMALL_PIECE = 420, NOTE_SPARE = 4
// Fits the words to the shape. The face changes where the display one would be too small to read.
export function fitted(t: Thing, shape: Shape, scale: number): void {
  // The words of a setting on its way out stay as they are and shrink with it.
  const { left } = t, shrunk = left ? Math.min(1, shape.w / left.w, shape.h / left.h) : 1
  const say = left ? t.say : label(t)
  const live = state.open == t
  const most = t.knob ? 74 : live ? 300 : 78
  // The opened piece keeps its name well inside it, or nearer its edge when that is only the title of a scene.
  const pad = live ? Math.max(t.most ? 14 : 20, t.most ? shape.h * 0.04 : shape.w * 0.07) : Math.max(9, shape.w * 0.045)
  const roomy = say.room * scale * shrunk
  let face = left ? t.face : say.face, size = left && left.size * shrunk
  if (!left && !face) {
    const show = measure(say.big, '')
    size = Crate.fit(shape, show.w, show.h * 0.86, roomy, pad) * 100
    // The title of a scene is by itself in a clear space, so it reads at a smaller size than a name in the crate.
    if (size < (live && t.most ? LEAST_TITLE : LEAST_DISPLAY) + (t.face == 'plain' ? 2 : 0)) face = 'plain'
  }
  if (!left && face) {
    const cap = face == 'plain' ? 27 : live ? 96 : 21
    const sized = (text: string) => {
      const { w, h } = measure(text, face)
      return Math.min(Crate.fit(shape, w, h, roomy, live ? pad : 7) * 100, cap)
    }
    size = sized(say.big)
    // A line too long to read in a small piece drops to what it plays.
    const short = !!say.short && size < (t.short ? 13.5 : 12.5)
    if (short) size = sized(say.short)
    if (t.short != short) {
      t.short = short
      t.ink.textContent = short ? say.short : say.big
    }
  }
  if (!left) size = Math.min(t.knob ? Math.max(size, LEAST_VALUE) : size, most, (live && t.most) || most)
  if (t.face != face) {
    t.face = face
    t.ink.className = `ink ${face}`
  }
  // What stands in for the word can be taller than it.
  const tall = (live && t.tall) || (measure(say.big, face).h * size) / 100
  const x = shape.x - shape.l, y = shape.y - shape.t + (live ? shape.h * (demos.of(t).low ?? 0) : 0)
  t.seat.style.transform = `translate(${x.toFixed(1)}px,${(y - roomy / 2).toFixed(1)}px)`
  t.ink.style.transform = `translate(-50%,-50%) scale(${(size / 100).toFixed(4)})`
  t.fit = { size, x, y: y - roomy / 2, w: (measure(say.big, face).w * size) / 100, h: tall }
  if (live) demos.of(t).fitted?.(t)
  if (say.small) t.small.style.transform = `translate(${x.toFixed(1)}px,${(y + tall / 2 - roomy / 2 + (t.knob ? 9 * shrunk : 30 + (t.gap || 0))).toFixed(1)}px) translate(-50%,-50%)${left ? ` scale(${shrunk.toFixed(3)})` : ''}`
  if (t.small.style.fontSize != (t.knob ? '16px' : '20px')) t.small.style.fontSize = t.knob ? '16px' : '20px'
  // A piece on its way in or out can be smaller than its note, which would hang off it.
  const bare = !!say.small && shape.w < SMALL_PIECE && measure(say.small, 'plain').w * (t.knob ? 0.16 : 0.2) * shrunk > shape.w + NOTE_SPARE
  if (t.bare != bare) t.small.style.visibility = (t.bare = bare) ? 'hidden' : ''
  if (t.demo) t.demo.style.transform = `translate(${shape.x.toFixed(1)}px,${(shape.y - roomy / 2 + (demos.of(t).over ? 0 : tall / 2 + 52 + t.room / 2)).toFixed(1)}px) translate(-50%,-50%)`
}
