// Stand-ins for the few DOM pieces the flow juices touch: an element with a class list, an inline style that
// holds custom properties, attributes, and the events dispatched on it. Real elements are covered by the browser suite.

export interface FakeFlowElement {
  nodeType: number
  isConnected: boolean
  /** The classes it carries. */
  classes: Set<string>
  classList: { add(name: string): void; remove(name: string): void; toggle(name: string): boolean; contains(name: string): boolean }
  /** Every inline declaration currently set. */
  declarations: Map<string, string>
  style: { getPropertyValue(name: string): string; setProperty(name: string, value: string): void; removeProperty(name: string): string }
  /** Attributes other than style. */
  attributes: Map<string, string>
  getAttribute(name: string): string | null
  removeAttribute(name: string): void
  /** Every event dispatched on it, in order. */
  events: Event[]
  dispatchEvent(event: Event): boolean
}

// An element with no classes, style or attributes, typed as an Element for the code under test.
export function fakeFlowElement(): FakeFlowElement & Element {
  const classes = new Set<string>()
  const declarations = new Map<string, string>()
  const attributes = new Map<string, string>()
  const el: FakeFlowElement = {
    nodeType: 1,
    isConnected: true,
    classes,
    classList: {
      add: (name) => void classes.add(name),
      remove: (name) => void classes.delete(name),
      toggle: (name) => (classes.delete(name) ? false : (classes.add(name), true)),
      contains: (name) => classes.has(name),
    },
    declarations,
    style: {
      getPropertyValue: (name) => declarations.get(name) ?? '',
      setProperty: (name, value) => void (value ? declarations.set(name, value) : declarations.delete(name)),
      removeProperty: (name) => {
        const old = declarations.get(name) ?? ''
        declarations.delete(name)
        return old
      },
    },
    attributes,
    // The style attribute is the declarations as they serialise; it is absent once removed with none left.
    getAttribute: (name) =>
      name == 'style'
        ? declarations.size
          ? [...declarations].map(([property, value]) => `${property}: ${value};`).join(' ')
          : (attributes.get('style') ?? null)
        : (attributes.get(name) ?? null),
    removeAttribute: (name) => void attributes.delete(name),
    events: [],
    dispatchEvent: (event) => (el.events.push(event), true),
  }
  return el as FakeFlowElement & Element
}
