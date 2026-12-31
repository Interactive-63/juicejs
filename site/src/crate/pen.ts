// The pen that writes the word "draw" on its opened piece: one line from the first letter to the last, which can run out
// the way it came. demonstrations.ts says when.
import { DRAW_WORD } from './draw-word'
import * as J from './juice'

// Clears what a play run backwards leaves: the browser keeps its first frame on, as it would before a delay.
export const rewound = (el) => el.getAnimations().forEach((a) => a.playbackRate < 0 && a.cancel())

// The word "draw" as a line, in the size its solid word has. `leave` takes it off the piece. A page opened straight on
// `draw` has not been laid out yet, so there is no size then and `fit` gives it one.
export function pen(parent, leave, size?) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.setAttribute('class', 'pen')
  svg.innerHTML = `<g>${DRAW_WORD.paths.map((d) => `<path d="${d}"/>`).join('')}</g>`
  parent.append(svg)
  const lines = [...svg.querySelectorAll('path')], group = svg.firstElementChild
  const lengths = lines.map((line) => line.getTotalLength()), all = lengths.reduce((a, b) => a + b, 0)
  // From the middle of the solid word's line down to its baseline, at 100 px.
  const BASELINE = 29.7
  const fit = (to) => {
    group.setAttribute('transform', `scale(${to / 100}) translate(${-DRAW_WORD.wide / 2} ${BASELINE})`)
    svg.style.strokeWidth = String(Math.max(3.6, 260 / to))
  }
  if (size) fit(size)
  // Each contour is blank, being drawn, or whole.
  const marks = lines.map((line) => ({ line, is: 'blank', run: null }))
  const blank = (m) => {
    m.is = 'blank'
    m.line.style.visibility = 'hidden'
  }
  marks.forEach(blank)
  // How long a whole contour takes to run out, the gap before the next one does, and how fast one that is part drawn
  // goes back along itself.
  const OUT = 260, GAP = 55, BACK = 6
  let clearing = null, turn = 0, drawn = false
  // Takes the line off the page: whole contours run out at their ends, one after another if they are given a time to
  // do it in, and the rest go back the way they came.
  function clear(ms = 0) {
    let before = 0
    const gone = marks.filter((m) => m.is != 'blank').map((m, i) => {
      const long = lengths[marks.indexOf(m)], time = ms ? { duration: (ms * long) / all, delay: (ms * before) / all, ease: 'linear' } : { duration: OUT * 2, delay: i * GAP, ease: 'ease-in' }
      before += long
      if (m.is == 'whole') m.run = J.play([{ type: 'draw', mode: 'to', ...time }], m.line)
      else m.run.playbackRate = -BACK
      const { run } = m
      return run.finished.then(() => {
        blank(m)
        run.stop()
        rewound(m.line)
      })
    })
    return (clearing = Promise.all(gone).then(() => (clearing = null)))
  }
  // Each contour is one play of the juice, starting where the last one ends.
  function write(ms) {
    let before = 0
    return Promise.all(marks.map((m, i) => {
      const run = (m.run = J.play([{ type: 'draw', duration: (ms * lengths[i]) / all, delay: (ms * before) / all, ease: 'linear' }], m.line))
      m.is = 'drawn part way'
      m.line.style.visibility = ''
      before += lengths[i]
      return run.finished.then(() => m.run == run && (m.is = 'whole'))
    }))
  }
  return {
    fit,
    // Whether there is a line to run out, drawn or on its way to being.
    drawn: () => drawn,
    draw(ms) {
      const mine = ++turn
      drawn = true
      return {
        finished: (clearing ?? clear()).then(() => mine == turn && write(ms)),
        stop: () => turn++,
      }
    },
    away(ms) {
      turn++
      drawn = false
      return { finished: clearing ?? clear(ms), stop() {} }
    },
    remove() {
      turn++
      leave(svg)
    },
  }
}
