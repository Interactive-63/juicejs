// The logo in the header of these pages. Each letter gives under a press, and the last two change when the site turns
// from Juice JS to Juice UI.
import { move } from '../crate/juice'
import { LETTERING } from '../data/docs/lettering'
import { choose } from './controls'
import { $, $$, after } from './page'

/** The site's two sides. */
export type Side = keyof typeof LETTERING

const UP = { response: 430, bounce: 0.5 }, DOWN = { response: 150, bounce: 0 }
// The two letters that change, and when each step of the change starts, ms.
const LAST = ['first', 'second']
const DOWN_APART = 60, SWAPPED_AT = 240, UP_APART = 55, WEIGHT_OFF = 130
// How long a pressed letter stays down once it is let go, ms, and how far the switch's thumb slides, px.
const HELD = 70, THUMB = 42

let letters: Record<string, ReturnType<typeof move>> = {}
let side: Side = 'js'

/** Makes the letters give, and puts the switch on the side the page is on. */
export function startLogo(): void {
  const logo = $<SVGElement>('.logo svg')
  letters = Object.fromEntries($$<SVGPathElement>('path', logo).map((path) => [path.dataset.letter!, move(path as unknown as HTMLElement)]))
  side = $('.logo').dataset.side as Side
  move($('.which .thumb'), 'snap').set({ x: side == 'ui' ? THUMB : 0 })
  logo.addEventListener('pointerdown', ({ target }) => {
    const { letter } = (target as SVGElement).dataset
    if (!letter) return
    const pressed = letters[letter == 'dot' ? 'i' : letter]!, release = new AbortController()
    pressed.to({ scaleY: 0.66, scaleX: 1.22 }, { spring: DOWN })
    const up = () => {
      release.abort()
      after(HELD, () => pressed.to({ scaleY: 1, scaleX: 1 }, { spring: UP }))
    }
    for (const type of ['pointerup', 'pointercancel']) addEventListener(type, up, { signal: release.signal })
  })
}

/** Turns the logo and its switch to one side of the site. */
export function turnLogo(to: Side): void {
  if (to == side) return
  side = to
  LAST.forEach((name, i) => after(i * DOWN_APART, () => letters[name]!.to({ scaleY: 0, scaleX: 1.35 }, { spring: DOWN })))
  after(SWAPPED_AT, () => {
    for (const name of ['e', ...LAST]) $(`.logo [data-letter=${name}]`).setAttribute('d', LETTERING[to].letters[name]!)
    LAST.forEach((name, i) => {
      letters[name]!.set({ scaleY: 0, scaleX: 0.7 })
      after(i * UP_APART, () => letters[name]!.to({ scaleY: 1, scaleX: 1 }, { spring: UP }))
    })
    // The e beside them takes the knock
    letters.e!.to({ scaleX: 0.94, scaleY: 1.05 }, { spring: DOWN })
    after(WEIGHT_OFF, () => letters.e!.to({ scaleX: 1, scaleY: 1 }, { spring: UP }))
  })
  $('.logo').setAttribute('aria-label', to == 'ui' ? 'Juice UI' : 'Juice JS')
  move($('.which .thumb'), 'snap').to({ x: to == 'ui' ? THUMB : 0 })
  for (const button of $$('.which button')) choose(button, button.dataset.side == to)
}
