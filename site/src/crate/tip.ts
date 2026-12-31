// What a setting says about itself, over it.
import type { Setting } from '../data/juices'
import { TIPS } from '../data/tips'
import * as J from './juice'
import { $, EDGE } from './page'
import { state } from './state'
import type { Thing } from './types'

const tip = $('.tip'), tipAt = J.move(tip, { response: 300, bounce: 0.2 })
// The rest before the first tip, the moment a tip is kept while the mouse crosses to the next setting, and how long
// a finger's stays to be read, ms.
export const TIP_REST = 180, TIP_KEPT = 90, TIP_READ = 2200
let told: Thing | null = null, telling: ReturnType<typeof setTimeout>
// The tip's size, kept from when its words last changed so that seating it reads nothing from the page.
let tipSize = { w: 0, h: 0 }
// A setting's tip: its juice's own, the one all juices share, or the reference's words.
export const tipFor = (p: Thing, s: Setting) => TIPS[`${p.def.name}.${s.name}`] ?? TIPS[s.name] ?? s.words
// Shows a setting's tip, or takes it away. Once one is up the next comes straight over.
export function tell(k: Thing | null, now = false, kept = TIP_KEPT): unknown {
  clearTimeout(telling)
  if (!k) return (telling = setTimeout(() => ((told = null), tip.classList.remove('here')), kept))
  if (!told && !now) return (telling = setTimeout(() => k.el.isConnected && tell(k, true), TIP_REST))
  const fresh = !told
  told = k
  tip.textContent = tipFor(k.piece, k.setting)
  hug()
  tip.classList.add('here')
  seatTip(fresh)
  if (fresh) tipAt.set({ scale: 0.8 }), tipAt.to({ scale: 1 }, { spring: { response: 260, bounce: 0.45 } })
}
// Makes the tip as narrow as its longest line. A box round balanced lines keeps the width they had before.
function hug(): void {
  tip.style.width = ''
  const words = document.createRange(), pads = getComputedStyle(tip)
  words.selectNodeContents(tip)
  const scale = tip.getBoundingClientRect().width / tip.offsetWidth
  tip.style.width = `${Math.ceil(words.getBoundingClientRect().width / scale + parseFloat(pads.paddingLeft) + parseFloat(pads.paddingRight)) + 1}px`
  tipSize = { w: tip.offsetWidth, h: tip.offsetHeight }
}
// Keeps the tip over its setting, and inside the crate.
export function seatTip(still = false): void {
  if (!told?.shape) return
  const half = tipSize.w / 2 + EDGE, { x, t } = told.shape
  tipAt[still ? 'set' : 'to']({ x: Math.min(state.stageWide - half, Math.max(half, x)), y: Math.max(tipSize.h + EDGE, t - 8) })
}
