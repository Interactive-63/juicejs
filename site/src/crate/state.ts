// What the crate's modules share: what is open and looked for, and every thing in the crate.
import type { Frame, Box, Point, Site, Thing } from './types'

/** Weights run to tens of thousands, so their springs carry hundreds. */
export const HUNDRED = 100
/** A weight this low leaves a piece no room at all. */
export const GONE = -160

interface State {
  /** The opened piece. */
  open: Thing | null
  /** The layer that is picked out, and what is looked for. */
  layer: string | null
  q: string
  /** Whether names show as the lines that move them, and where that change spreads from. */
  lines: boolean
  from?: Point
  /** The crate as it is laid out now, and as it is with nothing open. */
  laid?: Frame
  home?: { box: Box; key?: string | null; clearing?: Site }
  /** The room in the middle for the logo. */
  clearing?: Thing
  /** The settings of the opened juice, as pieces of their own. */
  knobs: Thing[]
  /** Where the mouse is, and where it was when the crate last rearranged itself, until it moves. */
  mouse: Point | null
  parked: Point | null
  /** The stage's width, px. */
  stageWide: number
  /** Counts the times the places have been finished off, so that a newer one ends the last. */
  finishing: number
  /** Whether the page has been laid out. */
  ready: boolean
}

export const state: State = { open: null, layer: null, q: '', lines: false, knobs: [], mouse: null, parked: null, stageWide: 0, finishing: 0, ready: false }

/** Everything in the crate: the pieces, the room for the logo and the settings of the opened piece. */
export const things: Thing[] = []
/** The pieces alone, one for each juice. */
export const pieces: Thing[] = []
