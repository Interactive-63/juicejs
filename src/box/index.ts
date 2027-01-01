// Entry for @interactive-63/juicejs/box: Juice Box, a tuned set of juices on the plain HTML elements a page already has. It writes
// each element's attributes, which the binder then reads like any other, and takes them away when turned off.
import { config } from '../core/config.js'
import { lookup } from '../core/registry.js'

/** An entry's attributes, by name without the prefix, each with its value. */
export type BoxAttributes = Record<string, string>

/** Per entry: attributes that replace its own, or false to switch it off. */
export type BoxOverrides = Partial<Record<keyof typeof ENTRIES, BoxAttributes | false>>

const BUTTONS = 'button,input[type=button],input[type=submit],input[type=reset]'
const DETAILS = 'details'
const DIALOGS = 'dialog'
const FIELDS = 'input,select,textarea'
const BARS = 'progress,meter'

// Each entry's elements and the attributes it writes on them.
const ENTRIES = {
  button: [BUTTONS, { press: '', click: 'tap' }],
  details: [DETAILS, { open: '' }],
  dialog: [DIALOGS, { open: '' }],
  field: [FIELDS, { invalid: 'nope' }],
  progress: [BARS, { smooth: 'from:value' }],
} satisfies Record<string, [selector: string, attributes: BoxAttributes]>

// The "whens" the binder owns. Any other attribute names an attached juice, written only once it is registered.
const WHENS = ['click', 'hover', 'focus', 'inview', 'enter', 'leave', 'load', 'invalid', 'submit', 'change', 'input']

// The undo of each root the Box is on.
const roots = new Map<Node, () => void>()

// Turns Juice Box on under a root, the document by default, and returns its undo. An entry's overrides replace
// its attributes, or switch it off with false; an unknown entry throws. Elements added later get their attributes
// too. An element already carrying an attribute in either form keeps its own. On the same root again it returns
// the first undo.
export function box(overrides: BoxOverrides = {}, root: Document | Element = document): () => void {
  for (const key in overrides) if (!(key in ENTRIES)) throw new TypeError(`[juicejs] box() has no entry named "${key}".`)
  const found = roots.get(root)
  if (found) return found

  const short = `${config().prefix}-`
  const long = `data-${short}`
  const table = Object.entries(ENTRIES).flatMap(([name, [selector, attributes]]) => {
    const own = overrides[name as keyof typeof ENTRIES] ?? attributes
    return own ? [[selector, own] as const] : []
  })
  // What the Box wrote on each element, so the undo takes off only its own.
  const written = new WeakMap<Element, [string, string][]>()

  // Writes an element's attributes for every entry it matches, skipping one it carries in either form, or an
  // attached juice that is not registered.
  const dress = (el: Element) => {
    for (const [selector, attributes] of table) {
      if (!el.matches(selector)) continue
      for (const [name, value] of Object.entries(attributes)) {
        if (el.hasAttribute(short + name) || el.hasAttribute(long + name) || (!WHENS.includes(name) && !lookup(name))) continue
        el.setAttribute(long + name, value)
        written.set(el, [...(written.get(el) ?? []), [long + name, value]])
      }
    }
  }
  // A node and every element inside it.
  const all = (node: Node): Element[] => (node.nodeType == 1 ? [node as Element, ...(node as Element).querySelectorAll('*')] : [])
  const top = root.nodeType == 9 ? (root as Document).documentElement : root

  const added = new MutationObserver((records) => records.forEach((record) => record.addedNodes.forEach((node) => all(node).forEach(dress))))
  added.observe(root, { childList: true, subtree: true })
  all(top).forEach(dress)

  // Stops dressing new elements and takes off each attribute the Box wrote that still holds its value.
  const undo = () => {
    if (roots.get(root) != undo) return
    roots.delete(root)
    added.disconnect()
    for (const el of all(top)) {
      for (const [name, value] of written.get(el) ?? []) if (el.getAttribute(name) == value) el.removeAttribute(name)
    }
  }
  roots.set(root, undo)
  return undo
}
