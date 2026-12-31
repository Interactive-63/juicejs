// The demonstrations as this crate has them: what they may do to it, and what the crate does back.
import plop from '../assets/plop.wav'
import { createDemonstrations } from './demonstrations'
import { wake } from './drawing'
import * as Crate from './geometry'
import * as J from './juice'
import { sized } from './knobs'
import { label, measure } from './labels'
import { poseOf } from './making-way'
import { crate, field, stage } from './page'
import * as Replay from './replay'
import { outwards, rattle, shade } from './shoves'
import { pieces, state } from './state'
import type { Thing } from './types'
import { fresh, reattach } from './wearing'

/** The demonstrations. They are there once makeDemos() has run. */
export let demos: ReturnType<typeof createDemonstrations>

// Makes the demonstrations, once the pieces are there.
export function makeDemos() {
  demos = createDemonstrations({
    crate, wake: () => wake(), wear: (p) => reattach(p), fresh,
    press: (p) => demos.pressed(p, field.value), isOpen: (p) => state.open == p, outwards, rattle, shade,
    // How big an opened piece is beside the 1,100 px the amounts were set for.
    size: () => Math.min(1, Math.max(0.34, state.stageWide / 1300)),
    // Puts a text on a piece in place of its name, or its name back.
    say(p, text) {
      p.showing = text
      label(p)
      wake()
    },
    // The line the visitor sees, and one written there in its place.
    line: () => field.value,
    reline(line) {
      field.value = line
      sized()
      return line
    },
    // The size a text would have on a piece.
    sizeFor: (p, text) => Crate.fit(p.shape, measure(text, '').w, measure(text, '').h * 0.86, p.say.room, Math.max(20, p.shape.w * 0.07)) * 100,
    stageBox: () => ({ w: stage.clientWidth, h: stage.clientHeight }),
    offset: (el) => poseOf(el) ? { x: poseOf(el).e, y: poseOf(el).f } : { x: 0, y: 0 },
    placeIn(el) {
      const a = el.getBoundingClientRect(), b = crate.getBoundingClientRect()
      return { x: a.left - b.left, y: a.top - b.top, w: a.width, h: a.height }
    },
  })
  J.sounds({ plop })
}

// The most a piece grows as it answers, and how much further round a name is kept clear, since it may be growing too.
const ANSWER = 0.5, AROUND_NAME = 1.35
// How far a piece can grow about its middle and stay on the stage and off the names round it.
function swellRoom(t: Thing): number {
  const { l, t: top, w, h, lines } = t.shape
  const cx = l + w / 2, cy = top + h / 2
  let most = Math.min(ANSWER, (2 * l) / w, (2 * (stage.clientWidth - l - w)) / w, (2 * top) / h, (2 * (stage.clientHeight - top - h)) / h)
  for (const q of pieces) {
    if (q == t || q.gone || !q.shape || !q.fit) continue
    const x = q.shape.l + q.fit.x, y = q.shape.t + q.fit.y, halfW = (q.fit.w / 2) * AROUND_NAME, halfH = (q.fit.h / 2) * AROUND_NAME
    // The name is clear until the last of the piece's sides has passed it.
    let clear = 0
    for (const { a, b, d } of lines) {
      const reach = d - a * cx - b * cy
      const nearest = a * x + b * y - Math.abs(a) * halfW - Math.abs(b) * halfH - d
      if (reach > 0) clear = Math.max(clear, nearest / reach)
    }
    most = Math.min(most, clear)
  }
  return Math.max(0, most)
}

// Has every other piece answer the event that `event` sends.
export function answerSplash() {
  // The event that `event` sends climbs to the crate, and each of the others answers it, the nearest first.
  crate.addEventListener('splash', (e) => {
    const from = pieces.find((p) => p.el == e.target) ?? state.open
    outwards(from, 1.5, 60, (t) => Replay.play(`pop(${swellRoom(t).toFixed(2)})`, t.el))
  })
}

// What pressing the opened piece does.
export const pressed = (p: Thing, event?: MouseEvent) => demos.pressed(p, field.value, event)
