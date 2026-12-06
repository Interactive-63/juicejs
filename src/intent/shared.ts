// What every Intent juice asks of an element: whether it may respond, its companion attributes, and short
// numbers for CSS.
import { config } from '../core/config.js'

// The pointer kinds that hover: a finger cannot be near something without touching it.
export const HOVERING = ['mouse', 'pen']

// Whether an element gives no response: disabled, marked disabled, or inert.
export const disabled = (el: Element): boolean => el.matches(':disabled,[aria-disabled="true"]') || !!el.closest('[inert]')

// A companion attribute's value, the short form first.
export function companion(el: Element, name: string): string | null {
  const prefix = config().prefix
  return el.getAttribute(`${prefix}-${name}`) ?? el.getAttribute(`data-${prefix}-${name}`)
}

// A value handed to CSS, rounded so the inline style holds short numbers.
export const short = (n: number): number => Math.round(n * 1000) / 1000

// A value held between -1 and 1.
export const unit = (n: number): number => Math.max(-1, Math.min(1, n))
