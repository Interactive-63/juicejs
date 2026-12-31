// A piece showing its juice where it lies in the crate, small, as the mouse rests on it.
import { demos } from './demos'
import * as J from './juice'
import { lineOf, starting } from './lines'
import * as Replay from './replay'
import { away, knock, outwards, sharpen } from './shoves'
import type { Thing } from './types'

// Numbers that have to be on show before they can change.
const SHOWN = { countUp: '0', roll: '1,250' }

// Shows a piece's juice where it lies, small, as the mouse rests on it.
export function taste(p: Thing): void {
  const name = p.def.name, line = lineOf(p.def, starting(p.def))
  // One that changes its word is let finish.
  if (p.tasting || ['sound', 'blip', 'vibrate'].includes(name)) return
  if (name == 'event' || name == 'call') return outwards(p, 0, 0, (t) => void (away(t, p).gap < 120 && knock(t, p, 500)))
  if (name == 'draw') {
    const pen = demos.pen(p)
    p.big.classList.add('penned')
    const tidy = p.tasting = () => ((p.tasting = null), pen.remove(), p.big.classList.remove('penned'))
    pen.draw(p.values.duration).finished.then(() => setTimeout(() => p.tasting == tidy && tidy(), 500))
    return
  }
  if (name in SHOWN) {
    let run
    // Opened part way, the number goes and the name is put straight back.
    const over = p.tasting = () => ((p.tasting = null), p.turning++, run?.stop(), (p.showing = null), p.word.to({ scaleX: 1, scaleY: 1 }))
    demos.turnOver(p, SHOWN[name], () => {
      run = J.play(line, p.ink)
      run.finished.then(() => setTimeout(() => p.tasting == over && demos.turnOver(p, null, () => (p.tasting = null)), 700))
    })
    return
  }
  const demo = demos.of(p)
  if (name == 'reveal') return demo.play(p, line)
  if (demo.cuts) p.run?.stop()
  demos.keep(p, Replay.play(line, name == 'tint' || name == 'flash' ? p.skin : name == 'scramble' ? p.ink : p.el))
  if (name == 'tint') demos.keep(p, Replay.play(line, p.skin.firstElementChild))
  if (name == 'setVar') sharpen(p)
}
