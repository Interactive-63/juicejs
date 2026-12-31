// The page as the docs' scripts reach it: finding elements, waiting, and which windows are narrow.

export const $ = <T extends Element = HTMLElement>(at: string, from: ParentNode = document) => from.querySelector<T>(at)
export const $$ = <T extends Element = HTMLElement>(at: string, from: ParentNode = document) => [...from.querySelectorAll<T>(at)]
export const root = document.documentElement
export const after = (ms: number, fn: () => void) => window.setTimeout(fn, ms)
export const clamp = (value: number, least: number, most: number) => Math.min(most, Math.max(least, value))

/** The width under which the menu folds into a bar. The styles in docs/small.css have the same one. */
export const NARROW = matchMedia('(max-width: 820px)')
