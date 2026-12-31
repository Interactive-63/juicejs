// open: a panel opens and closes on a spring of its real height, and turns round mid-move at the speed it had.
// Its attribute's value is its state: "false" is closed, anything else open. On <details> the element's own open
// attribute is the state, and the summary's click is taken over so a close can play before the content goes. On
// <dialog> its own open attribute is the state too: it grows from the element that opened it, and closes at once.
import { config } from '../core/config.js'
import { reduced } from '../core/reduced.js'
import type { AttachApi, AttachedDef, Mover } from '../core/registry.js'
import type { SpringInput } from '../core/spring-input.js'
import { morph, originOf } from './morph.js'
import { measure } from './rect.js'
import { flush } from './writer.js'

// The gestures that can open a dialog: a press, or Enter or Space on a focused control.
const OPENING = ['pointerdown', 'keydown']
const OPENING_KEYS = ['Enter', ' ']

// The element last pressed or key-activated, and how many dialogs are listening for it.
let opener: Element | undefined
let dialogs = 0

// Keeps the element a gesture began on, as the one a dialog opening next grows from.
function note(event: Event): void {
  if (event.type[0] == 'p' || OPENING_KEYS.includes((event as KeyboardEvent).key)) opener = event.target as Element
}

// A dialog grows from its opener's box to its own each time its open attribute appears. With no opener, one that
// has left the page or is hidden, or under reduced motion, it just opens. Closing writes nothing.
function dialog(el: HTMLDialogElement, spring: SpringInput, api: AttachApi): () => void {
  if (!dialogs++) OPENING.forEach((type) => document.addEventListener(type, note, true))
  let mover: Mover | undefined
  const watcher = new MutationObserver(() => {
    if (!el.open || !opener?.isConnected || reduced()) return
    const [rest, from] = measure([el, opener])
    if (!from!.width && !from!.height) return
    mover ??= api.move(el)
    const [x, y, scaleX, scaleY] = morph(rest!, from!, originOf(el))
    mover.set({ x, y, scaleX, scaleY })
    flush(el)
    mover.to({ x: 0, y: 0, scaleX: 1, scaleY: 1 }, { spring })
  })
  watcher.observe(el, { attributeFilter: ['open'] })
  return () => {
    watcher.disconnect()
    if (!--dialogs) {
      opener = undefined
      OPENING.forEach((type) => document.removeEventListener(type, note, true))
    }
  }
}

export const open: AttachedDef<{ spring: SpringInput }> = {
  name: 'open',
  kind: 'attached',
  layer: 'motion',
  defaults: { spring: 'open' },
  reduced: 'instant',
  state: true,

  attach(el, p, api) {
    if (el instanceof HTMLDialogElement) return dialog(el, p.spring, api)
    const panel = el as HTMLElement
    const style = panel.style
    const details = el instanceof HTMLDetailsElement ? el : undefined
    const prefix = config().prefix
    const names = [`${prefix}-open`, `data-${prefix}-open`]
    // The border-box height, springing between closed and the content's natural height.
    const height = api.spring(p.spring)
    let opened = details ? details.open : (el.getAttribute(names[0]!) ?? el.getAttribute(names[1]!)) != 'false'
    // What the juice last wrote to a <details>'s open attribute, so its own toggles are told from anyone else's.
    let written = opened
    // A closed <details> keeps its summary row: its height when closed, once known.
    let shut: number | undefined
    // The panel's padding and border, top and bottom, and how much of that its box sizing leaves out of height.
    let edges = 0
    let extra = 0
    // The author's own inline height and overflow, put back at rest.
    let kept = ['', '']
    let frame: (() => void) | undefined
    let content: ResizeObserver | undefined

    // The panel's border-box height as it rests now, with its edges and box sizing read afresh.
    const resting = () => {
      const computed = getComputedStyle(el)
      edges = ['paddingTop', 'paddingBottom', 'borderTopWidth', 'borderBottomWidth'].reduce((sum, key) => sum + parseFloat(computed[key as 'paddingTop']), 0)
      extra = computed.boxSizing == 'content-box' ? edges : 0
      return parseFloat(computed.height) + extra || 0
    }

    // The border-box height the content asks for.
    const natural = () => {
      const computed = getComputedStyle(el)
      return el.scrollHeight + parseFloat(computed.borderTopWidth) + parseFloat(computed.borderBottomWidth)
    }

    // Puts the author's inline value back, or removes the property.
    const restore = (property: string, value: string) => (value ? style.setProperty(property, value) : style.removeProperty(property))

    // At an end: a closed panel is hidden (a <details> loses open, and its closed height is kept), the inline height
    // and overflow go, and the page is told unless the juice is being taken off.
    const land = (quiet?: boolean) => {
      frame?.()
      frame = undefined
      height.stop()
      content?.disconnect()
      if (!opened) {
        if (details) details.open = written = false
        else panel.hidden = true
      }
      restore('height', kept[0]!)
      restore('overflow', kept[1]!)
      if (!el.getAttribute('style')) el.removeAttribute('style')
      if (details && !opened) shut = resting()
      if (!quiet) api.emit(el, opened ? 'open' : 'close')
    }

    // Each frame of a move: writes the height for the box sizing, and lands once the spring is at rest.
    const tick = () => {
      style.setProperty('height', `${Math.max(0, height.value - extra)}px`)
      if (height.value == height.target && !height.velocity) land()
    }

    // Opens or closes from where it is, at the speed it has. From rest the panel is shown at its current height
    // before anything can paint; opening measures the content once, and again whenever the content changes size.
    const go = (next: boolean) => {
      opened = next
      if (!frame) {
        kept = [style.getPropertyValue('height'), style.getPropertyValue('overflow')]
        const now = resting()
        const summary = details?.querySelector(':scope > summary') as HTMLElement | null
        height.set(panel.hidden ? 0 : now)
        shut ??= (summary?.offsetHeight ?? 0) + edges
        style.setProperty('overflow', 'hidden')
        style.setProperty('height', `${Math.max(0, height.value - extra)}px`)
        panel.hidden = false
        if (details) details.open = written = true
        frame = api.clock.add(tick, 'write')
      }
      if (next) {
        content ??= new ResizeObserver(() => opened && frame && height.to(natural()))
        for (const child of el.children) content.observe(child)
        height.to(natural())
      } else {
        content?.disconnect()
        height.to(details ? shut! : 0)
      }
      tick()
    }

    // A change made elsewhere, or the juice coming off: the state lands at once.
    const jump = (next: boolean, quiet?: boolean) => {
      opened = next
      if (frame) land(quiet)
      else if (!quiet) api.emit(el, opened ? 'open' : 'close')
    }

    // Its own summary's click, by pointer or by Enter and Space: the juice opens or closes it instead. A click on a
    // link or control inside the summary is left to it.
    const click = (event: MouseEvent) => {
      const summary = (event.target as Element).closest?.('a[href],button,input,select,textarea,label,summary')
      if (summary && summary == el.querySelector(':scope > summary')) {
        event.preventDefault()
        go(!opened)
      }
    }

    // A toggle the juice did not make: script, find in page, or another row of a name group.
    const toggle = () => details!.open != written && jump((written = details!.open))

    const watcher = new MutationObserver(() => {
      const next = (el.getAttribute(names[0]!) ?? el.getAttribute(names[1]!)) != 'false'
      if (next != opened) go(next)
    })

    if (details) {
      if (!opened) shut = resting()
      el.addEventListener('click', click as EventListener)
      el.addEventListener('toggle', toggle)
    } else {
      panel.hidden = !opened
      watcher.observe(el, { attributeFilter: names })
    }
    return () => {
      watcher.disconnect()
      el.removeEventListener('click', click as EventListener)
      el.removeEventListener('toggle', toggle)
      if (frame) jump(opened, true)
    }
  },
}
