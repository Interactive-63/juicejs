// The shapes of what the crate's modules hand each other.
import type { Mover, Spring } from '../../../src/core/registry.js'
import type { SpringInput } from '../../../src/core/spring-input.js'
import type { Juice, Setting } from '../data/juices'

export type { SpringInput }

/** A point in the crate, px. */
export interface Point {
  x: number
  y: number
}

/** A box by its sides, px. */
export interface Box {
  l: number
  t: number
  r: number
  b: number
}

/** The line a * x + b * y = d, with (a, b) pointing out of the piece it is a side of. */
export interface Line {
  a: number
  b: number
  d: number
}

/** A corner of a polygon, with the line that leaves it. */
export interface Corner extends Point {
  e?: Line
}

/** A place in the crate and how much weight it has when the room is shared out. */
export interface Site extends Point {
  w: number
  /** The area it asks for, px squared. */
  area?: number
  /** Where it is held, if it may not move. */
  pin?: Point
  /** What it is the place of. */
  of?: Thing
  /** The way it lies from the opened piece, in radians. */
  angle?: number
}

/** A piece as it is drawn: its path in its own box, its sides and its middle. */
export interface Shape extends Point {
  path: string
  lines: Line[]
  area: number
  l: number
  t: number
  w: number
  h: number
}

/** The opened piece as a juice has it, which the lines round it are carried along by. */
export interface Moved {
  /** Which site it is. */
  of: number
  /** Every site where it rests. */
  rest: Site[]
  /** How it has moved, about (cx, cy). */
  m: Pick<DOMMatrix, 'a' | 'b' | 'c' | 'd' | 'e' | 'f'>
  cx: number
  cy: number
  /** Only ever closes in on the others, as something lifted off the crate does. */
  push?: boolean
  /** The places to draw the line with another piece from, where that is not where the piece itself is. */
  pair?: (other: number) => Site[] | false
}

/** How the crate first shows itself: `arrive` closes in round the logo, and `still` is just there. */
export type Arrival = 'arrive' | 'still'

/** The crate as laid out for one size of screen and one opened piece. */
export interface Frame {
  W: number
  H: number
  phone: boolean
  box: Box
  clearing: { wide: number; high: number; area: number }
  /** The middle of the clearing, or of the opened piece. */
  middle?: Point
  /** Where the words and the line go under an opened piece. */
  foot?: { x: number; w: number; y?: number }
  footHigh?: number
  /** Where the rest of the pieces start below an opened one on a phone. */
  rows?: number
  sites?: Site[]
}

/**
 * One thing in the crate: a piece, one of its settings or the room for the logo. It is a site on springs, and the button
 * it is drawn as. A piece gains and loses parts as it opens and closes, and each demonstration keeps its own on it.
 */
export interface Thing {
  el: HTMLElement | null
  x: Spring
  y: Spring
  /** Its weight, in hundreds. */
  w: Spring
  /** How much it is hovered, and how much it is pressed. */
  h: Spring
  d: Spring
  skin?: HTMLElement
  seat?: HTMLElement
  big?: HTMLElement
  ink?: HTMLElement
  small?: HTMLElement
  /** The juice a piece is of, its settings' values and what moves its word. */
  def?: Juice
  values?: Record<string, any>
  word?: Mover
  /** The setting it is, of which piece, how full it is and how much room it asks for. */
  knob?: boolean
  setting?: Setting
  piece?: Thing
  frac?: () => number
  asks?: () => number
  /** Its place at home, its place now and the shape it was last drawn in. */
  at?: Site
  to?: Site
  shape?: Shape
  spec?: SpringInput
  /** What sits on an opened piece. */
  demo?: HTMLElement
  [more: string]: any
}

/** A drink's name and its two colours: rim, then flesh. */
export type Fruit = [name: string, colours: string[]]

/** How a juice shows itself on its opened piece. One with nothing here has its line played on the piece itself. */
export interface Demonstration {
  /** The thing it shows the juice on, and which part of that is the thing. */
  html?: string
  thing?: string
  /** How many ems wide and tall a scene is. */
  wide?: number
  tall?: number
  /** Sets the piece up as it opens, and puts it back as it closes. */
  dress?(p: Thing, bar?: any): void
  undress?(p: Thing, bar?: any): void
  /** The piece has been drawn at a new size. */
  fitted?(p: Thing, bar?: any): void
  /** Plays the line, or what it plays on, or puts the juice on for as long as the piece is open. */
  play?(p: Thing, line: any, event?: Event): any
  on?(p: Thing): Element
  wear?(p: Thing, values: Record<string, any>): () => void
  /** The rest is read by demonstrations.ts, or by the demonstration itself. */
  [more: string]: any
}

/** What the crate lets the demonstrations do to it. */
export interface Kit {
  crate: HTMLElement
  /** Draws the crate on the next frame. */
  wake(): void
  /** Puts a piece's juice on it again with its settings as they are. */
  wear(p: Thing): void
  /** Tells Juice JS that things have moved. */
  fresh(): void
  press(p: Thing): void
  isOpen(p: Thing): boolean
  outwards(from: Thing, slow: number, start: number, fn: (t: Thing) => void): void
  rattle(t: Thing, speed: number): void
  shade(p: Thing, on?: boolean): void
  /** How big an opened piece is beside the one the amounts were set for. */
  size(): number
  say(p: Thing, text: string | null): void
  line(): string
  reline(line: string): string
  sizeFor(p: Thing, text: string): number
  stageBox(): { w: number; h: number }
  offset(el: Element): Point
  placeIn(el: Element): Point & { w: number; h: number }
}
