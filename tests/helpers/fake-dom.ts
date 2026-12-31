// Stand-ins for the few browser pieces the core and the writer touch, so their logic runs in Node.
// Real elements and real frames are covered by the browser suite.

export interface FakeElement {
  isConnected: boolean
  /** Computed values of translate, rotate and scale, as the dev warning reads them. */
  computed: Record<string, string>
  /** Every inline declaration currently set. */
  declarations: Map<string, string>
  /** Attributes removed, in order. */
  removedAttributes: string[]
  style: {
    getPropertyValue(name: string): string
    setProperty(name: string, value: string): void
    removeProperty(name: string): string
    readonly length: number
  }
  /** The style attribute as the inline declarations serialise; other attributes are absent. */
  getAttribute(name: string): string | null
  removeAttribute(name: string): void
  tagName: string
  id: string
}

// An element with an inline style and nothing else, typed as an Element for the code under test.
export function fakeElement(computed: Record<string, string> = {}): FakeElement & Element {
  const declarations = new Map<string, string>()
  const removedAttributes: string[] = []
  const el: FakeElement = {
    isConnected: true,
    computed: { translate: 'none', rotate: 'none', scale: 'none', ...computed },
    declarations,
    removedAttributes,
    style: {
      getPropertyValue: (name) => declarations.get(name) ?? '',
      // An empty value removes the property, as the browser's does.
      setProperty: (name, value) => void (value ? declarations.set(name, value) : declarations.delete(name)),
      removeProperty: (name) => {
        const old = declarations.get(name) ?? ''
        declarations.delete(name)
        return old
      },
      get length() {
        return declarations.size
      },
    },
    getAttribute: (name) =>
      name == 'style' ? [...declarations].map(([property, value]) => `${property}: ${value};`).join(' ') : null,
    removeAttribute: (name) => void removedAttributes.push(name),
    tagName: 'DIV',
    id: '',
  }
  Object.assign(globalThis, {
    getComputedStyle: (target: FakeElement) => ({ getPropertyValue: (name: string) => target.computed[name] ?? '' }),
  })
  return el as FakeElement & Element
}

export interface FakeFrames {
  /** Frame requests waiting to run. */
  readonly pending: number
  /** Runs every waiting frame request, `gap` ms after the last frame. */
  frame(gap?: number): void
}

// A hand-driven requestAnimationFrame. Frames run only when asked for.
export function fakeFrames(): FakeFrames {
  const callbacks = new Map<number, FrameRequestCallback>()
  let id = 0
  let time = 0
  const frames: FakeFrames = {
    get pending() {
      return callbacks.size
    },
    frame(gap = 1000 / 60) {
      time += gap
      const due = [...callbacks.values()]
      callbacks.clear()
      for (const callback of due) callback(time)
    },
  }
  Object.assign(globalThis, {
    requestAnimationFrame: (callback: FrameRequestCallback) => {
      callbacks.set(++id, callback)
      return id
    },
    cancelAnimationFrame: (handle: number) => callbacks.delete(handle),
  })
  return frames
}

// Removes the stand-ins so a later test file starts from plain Node.
export function removeFakes(): void {
  for (const name of ['getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'matchMedia', 'reportError']) {
    delete (globalThis as Record<string, unknown>)[name]
  }
}
