// The page's one pointer: a passive listener on the document, shared by every attached juice that answers
// the mouse. It listens only while something is subscribed.
import type { Pointer } from '../core/registry.js'

const subscribers = new Set<() => void>()
let unlisten: (() => void) | undefined

// Tells every subscriber the pointer or the page has moved. One that throws is reported and the rest carry on.
function tell(): void {
  for (const fn of [...subscribers]) {
    try {
      fn()
    } catch (error) {
      globalThis.reportError?.(error)
    }
  }
}

// Records where the pointer is and what kind it is.
function moved(event: PointerEvent): void {
  live.x = event.clientX
  live.y = event.clientY
  live.type = event.pointerType
  tell()
}

// The pointer has left the window, so it is nowhere near anything.
function left(event: PointerEvent): void {
  if (!event.relatedTarget) {
    live.x = live.y = Infinity
    tell()
  }
}

// Adds the document listeners and returns their remover.
function listen(): () => void {
  const options = { capture: true, passive: true }
  const listeners: [string, (event: any) => void][] = [
    ['pointermove', moved],
    ['pointerdown', moved],
    ['pointerout', left],
    ['scroll', tell],
  ]
  listeners.forEach(([type, fn]) => document.addEventListener(type, fn, options))
  return () => listeners.forEach(([type, fn]) => document.removeEventListener(type, fn, options))
}

const live = {
  x: Infinity,
  y: Infinity,
  type: '',

  // Calls fn on every move and scroll until the returned remover is called. The first subscriber starts the
  // listeners and the last to leave stops them.
  subscribe(fn: () => void): () => void {
    const entry = () => fn()
    subscribers.add(entry)
    unlisten ??= listen()
    return () => {
      if (subscribers.delete(entry) && !subscribers.size) {
        unlisten?.()
        unlisten = undefined
      }
    }
  },
}

export const pointer: Pointer = live
