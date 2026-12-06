// The shared overlay: one fixed holder over the whole viewport, added to the page on first use, hidden from
// screen readers and the pointer, with a layer of its own for each screen flash or vignette that plays.
import { config } from '../core/config.js'
import type { Mode, PlayContext } from '../core/registry.js'
import { pulse } from './pulse.js'

let overlay: HTMLElement | undefined

// Pulses a new layer filled with `background` to `amount` opacity on the juice's timing, once a firing
// however many targets there are: there is one viewport. The overlay sits on <body>, outside any screen
// element, whose transform would carry a fixed layer along, and is put back if the page removed it. A layer
// goes once its animation is cancelled, or finishes without holding its peak, so a held one stays until
// released.
export function wash(
  ctx: PlayContext<any>,
  p: { amount: number; attack: number; duration: unknown; mode: Mode; ease?: string },
  background: string,
): Animation | undefined {
  if (ctx.index) return
  const node = document.createElement('div')
  node.style.cssText = `position:absolute;inset:0;opacity:0;background:${background}`
  const animation = ctx.animate(pulse(ctx, { opacity: p.amount }, p), undefined, node)
  const drop = () => node.remove()
  animation.addEventListener('cancel', drop)
  animation.addEventListener('finish', () => animation.effect!.getTiming().fill != 'forwards' && drop())
  if (!overlay) {
    overlay = document.createElement('div')
    overlay.setAttribute('aria-hidden', 'true')
  }
  overlay.style.cssText = `position:fixed;inset:0;pointer-events:none;z-index:${config().zIndex}`
  if (!overlay.isConnected) document.body.append(overlay)
  overlay.append(node)
  return animation
}
