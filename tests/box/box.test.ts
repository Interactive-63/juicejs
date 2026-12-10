// Juice Box on a small fake document: each entry's attributes, an element's own attribute in either form left alone,
// an unregistered attached juice skipped, entries switched off or replaced, an unknown entry, elements added later,
// the undo taking off only its own, and one Box per root.
import { afterEach, beforeEach, expect, it } from 'vitest'
import type { AttachedDef } from '../../src/core/registry.js'
import { fresh } from '../helpers/fresh.js'

interface FakeNode {
  nodeType: number
  tagName: string
  attributes: Map<string, string>
  children: FakeNode[]
  hasAttribute(name: string): boolean
  getAttribute(name: string): string | null
  setAttribute(name: string, value: string): void
  removeAttribute(name: string): void
  matches(selector: string): boolean
  querySelectorAll(selector: '*'): FakeNode[]
}

// An element of a tag with attributes and children. matches() reads the selector lists the Box uses: tags, each
// optionally with one [attribute=value].
function el(tag: string, attributes: Record<string, string> = {}, children: FakeNode[] = []): FakeNode {
  const node: FakeNode = {
    nodeType: 1,
    tagName: tag.toUpperCase(),
    attributes: new Map(Object.entries(attributes)),
    children,
    hasAttribute: (name) => node.attributes.has(name),
    getAttribute: (name) => node.attributes.get(name) ?? null,
    setAttribute: (name, value) => void node.attributes.set(name, value),
    removeAttribute: (name) => void node.attributes.delete(name),
    matches: (selector) =>
      selector.split(',').some((one) => {
        const [, name, key, value] = /^\s*(\w+)(?:\[(\w+)=(\w+)\])?\s*$/.exec(one)!
        return name == tag && (!key || node.attributes.get(key) == value)
      }),
    querySelectorAll: () => node.children.flatMap((child) => [child, ...child.querySelectorAll('*')]),
  }
  return node
}

// What each fake observer was told to watch, and its callback, so a test can report nodes added later.
let observers: { callback: (records: object[]) => void; connected: boolean }[] = []

let lib: Awaited<ReturnType<typeof fresh>>
let box: typeof import('../../src/box/index.js').box
let WHENS: string[]

beforeEach(async () => {
  observers = []
  ;(globalThis as Record<string, unknown>).MutationObserver = function (callback: (records: object[]) => void) {
    const observer = { callback, connected: false, observe: () => void (observer.connected = true), disconnect: () => void (observer.connected = false) }
    observers.push(observer)
    return observer
  }
  lib = await fresh()
  // Loaded after the fresh modules, so the Box reads the same register and configuration as the test.
  box = (await import('../../src/box/index.js')).box
  WHENS = (await import('../../src/dom/bind.js')).WHENS
})

afterEach(() => {
  delete (globalThis as Record<string, unknown>).MutationObserver
})

// Registers stand-ins for the attached juices the Box names.
function register(...names: string[]): void {
  for (const name of names) lib.use({ name, kind: 'attached', layer: 'motion', defaults: {}, reduced: 'same', attach: () => () => {} } as AttachedDef)
}

// A page holding one of each element the Box knows, under a root element.
function page() {
  const els = {
    button: el('button'),
    submit: el('input', { type: 'submit' }),
    details: el('details'),
    dialog: el('dialog'),
    text: el('input', { type: 'text' }),
    select: el('select'),
    progress: el('progress'),
    meter: el('meter'),
    div: el('div'),
  }
  return { root: el('main', {}, Object.values(els)), ...els }
}

// The attributes an element carries, as an object.
const attrs = (node: FakeNode) => Object.fromEntries(node.attributes)

it('writes each entry its attributes in the long form', () => {
  register('press', 'open', 'smooth')
  const p = page()
  box({}, p.root as never)
  expect(attrs(p.button)).toEqual({ 'data-juice-press': '', 'data-juice-click': 'tap' })
  expect(attrs(p.submit)).toEqual({ type: 'submit', 'data-juice-press': '', 'data-juice-click': 'tap', 'data-juice-invalid': 'nope' })
  expect([attrs(p.details), attrs(p.dialog)]).toEqual([{ 'data-juice-open': '' }, { 'data-juice-open': '' }])
  expect([attrs(p.text)['data-juice-invalid'], attrs(p.select)['data-juice-invalid']]).toEqual(['nope', 'nope'])
  expect([attrs(p.progress), attrs(p.meter)]).toEqual([{ 'data-juice-smooth': 'from:value' }, { 'data-juice-smooth': 'from:value' }])
  expect(attrs(p.div)).toEqual({})
})

it('leaves an attribute the element carries in either form, and follows the configured prefix', () => {
  register('press')
  lib.config({ prefix: 'fx' })
  const short = el('button', { 'fx-click': 'success' })
  const long = el('button', { 'data-fx-press': 'lift' })
  box({}, el('main', {}, [short, long]) as never)
  expect(attrs(short)).toEqual({ 'fx-click': 'success', 'data-fx-press': '' })
  expect(attrs(long)).toEqual({ 'data-fx-press': 'lift', 'data-fx-click': 'tap' })
})

it('skips an attached juice that is not registered, and writes the "whens" whatever is registered', () => {
  const p = page()
  box({ details: Object.fromEntries(WHENS.map((when) => [when, 'pop'])) }, p.root as never)
  expect(attrs(p.button)).toEqual({ 'data-juice-click': 'tap' })
  expect(Object.keys(attrs(p.details))).toEqual(WHENS.map((when) => `data-juice-${when}`))
  expect([attrs(p.dialog), attrs(p.progress)]).toEqual([{}, {}])
})

it('switches an entry off with false, replaces one given attributes, and throws for an unknown entry', () => {
  register('press')
  const p = page()
  box({ button: false, field: { invalid: 'shake' } }, p.root as never)
  expect([attrs(p.button), attrs(p.text)]).toEqual([{}, { type: 'text', 'data-juice-invalid': 'shake' }])
  expect(() => box({ toast: false } as never, el('main') as never)).toThrow(TypeError)
})

it('dresses elements added later', () => {
  const root = el('main')
  box({}, root as never)
  const later = el('section', {}, [el('button')])
  observers[0]!.callback([{ addedNodes: [later] }])
  expect(attrs(later.children[0]!)).toEqual({ 'data-juice-click': 'tap' })
})

it('takes off only the attributes it wrote that still hold its value, and stops watching', () => {
  register('press')
  const p = page()
  p.button.setAttribute('juice-hover', 'lift')
  const undo = box({}, p.root as never)
  p.button.setAttribute('data-juice-click', 'success')
  undo()
  expect(attrs(p.button)).toEqual({ 'juice-hover': 'lift', 'data-juice-click': 'success' })
  expect(attrs(p.submit)).toEqual({ type: 'submit' })
  expect(observers[0]!.connected).toBe(false)
})

it('returns the first undo for a second call on the same root, and a fresh Box after the undo', () => {
  const root = el('main')
  const undo = box({}, root as never)
  expect(box({}, root as never)).toBe(undo)
  undo()
  expect(box({}, root as never)).not.toBe(undo)
})
