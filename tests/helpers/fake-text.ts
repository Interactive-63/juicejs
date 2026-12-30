// Stand-ins for the few DOM pieces the text juices touch: elements holding text and child elements, with
// attributes and an inline style, a document that makes them, and a width for some text. Real layout is covered
// by the browser suite.

// The width of a character, in px. The narrow ones differ, as they do in most fonts, and a zero-width space has none.
const WIDE = 10
const NARROW = 4
export const fakeWidth = (text: string): number =>
  [...text].reduce((sum, char) => sum + (char == '\u200b' ? 0 : '1,.'.includes(char) ? NARROW : WIDE), 0)

export interface FakeElement {
  tagName: string
  style: { cssText: string }
  /** Text and child elements, in order. */
  nodes: (FakeElement | string)[]
  readonly childElementCount: number
  textContent: string
  getAttribute(name: string): string | null
  hasAttribute(name: string): boolean
  setAttribute(name: string, value: string): void
  removeAttribute(name: string): void
  append(...nodes: (FakeElement | string)[]): void
  prepend(...nodes: (FakeElement | string)[]): void
  replaceChildren(...nodes: (FakeElement | string)[]): void
}

// An element holding the given text, typed as an Element for the code under test.
export function fakeTextElement(text = '', tagName = 'SPAN'): FakeElement & Element {
  const attributes = new Map<string, string>()
  const el: FakeElement = {
    tagName,
    style: { cssText: '' },
    nodes: text ? [text] : [],
    get childElementCount() {
      return el.nodes.filter((node) => typeof node != 'string').length
    },
    get textContent() {
      return el.nodes.map((node) => (typeof node == 'string' ? node : node.textContent)).join('')
    },
    set textContent(value) {
      el.nodes = value ? [value] : []
    },
    getAttribute: (name) => attributes.get(name) ?? null,
    hasAttribute: (name) => attributes.has(name),
    setAttribute: (name, value) => void attributes.set(name, value),
    removeAttribute: (name) => void attributes.delete(name),
    append: (...nodes) => void el.nodes.push(...nodes),
    prepend: (...nodes) => void el.nodes.unshift(...nodes),
    replaceChildren: (...nodes) => void (el.nodes = nodes),
  }
  return el as FakeElement & Element
}

// Installs a document whose elements are fakes, in the given language, and the width their text takes up.
export function fakeTextDocument(lang = 'en-AU'): void {
  Object.assign(globalThis, {
    document: { createElement: (tag: string) => fakeTextElement('', tag.toUpperCase()), documentElement: { lang } },
    getComputedStyle: (el: FakeElement) => ({ width: `${fakeWidth(el.textContent)}px` }),
  })
}

// Removes the document so a later test file starts from plain Node.
export function removeTextFakes(): void {
  delete (globalThis as Record<string, unknown>).document
  delete (globalThis as Record<string, unknown>).getComputedStyle
}
