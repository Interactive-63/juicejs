// The parts of the page the crate's modules work with, found once.
import { state } from './state'

/** The first element a selector finds. */
export const $ = <E extends HTMLElement = HTMLElement>(q: string, from: ParentNode = document) => from.querySelector<E>(q)!

/** The line under the crate: text that can be typed in, so that it wraps, read and written as a field is. */
interface LineField extends HTMLElement {
  value: string
  select(): void
}

export const root = document.documentElement
export const site = $('.site'), stage = $('.stage'), crate = $('.crate'), hello = $('.hello'), place = $('.place')
export const foot = $('.foot'), field = $<LineField>('#line'), find = $<HTMLInputElement>('#find'), ring = $('.ring path')

/** Whether there is a mouse, and whether less motion is asked for. */
export const MOUSE = matchMedia('(any-hover: hover)').matches
export const STILL = matchMedia('(prefers-reduced-motion: reduce)').matches
/** The widest a phone's page is, and the room left at the crate's sides, px. */
export const PHONE = 820
export const EDGE = 12

/** Gives the line what a field has, and keeps the stage's width as it changes. */
export function readyPage(): void {
  Object.defineProperty(field, 'value', { get: () => field.textContent, set: (text) => (field.textContent = text) })
  field.select = () => getSelection()!.selectAllChildren(field)
  // The width is asked for on every frame, and reading it off the page part way through one has the whole crate laid out
  // an extra time.
  state.stageWide = stage.clientWidth
  new ResizeObserver(() => (state.stageWide = stage.clientWidth)).observe(stage)
}
