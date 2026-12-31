// Draws one of each kind of thing the page will draw, out of sight, while the page loads. A browser gets the graphics
// card ready for a kind of drawing the first time it is needed and holds the whole page still meanwhile, so without
// this the first piece opened stutters. It keeps what it made, so a later visit is through this in a few frames.
import * as Art from './art'
import * as J from './juice'

// A solid curtain would hide the samples from the browser too, which then skips them. This much shows nothing.
const CURTAIN = 0.999
// Each set stays until this many frames in a row came on time, since the first few can pass before any of it is
// drawn. A slow computer is never on time, so a frame not much longer than the one before it counts too. The whole
// never takes longer than this, ms.
const CALM = 6, ON_TIME = 22, STEADY = 1.3, LONGEST = 2000
// How long it runs before it says anything, and how long that then stays, ms.
const QUIET = 1200, SAID = 500
// The blurs that are each drawn their own way, px: close together while small, then one for each doubling.
const BLURS = [0.3, 0.6, 1, 1.5, 2, 2.7, 3.3, 4, 5.5, 8, 11, 16, 24, 34, 48]
const PLUM = '#2B0F2A', ORANGE = '#FF9E2C'
const SHAPE = 'M0 300C0 80 180 0 480 0S960 90 960 310 770 600 480 600 0 520 0 300Z'

// What moves is drawn apart from what is still, by another part of the browser, so these say they will move.
const moving = (what: string, style: string) => `will-change:${what};${style}`
// The same for a filter.
const filtered = (filter: string) => moving('filter', `filter:${filter}`)

// An opened piece, a word on one, and a scrap of text with a filter, in a grid.
const piece = (kind: string, inside: string, style = '') =>
  `<div class="piece live full ${kind}" style="width:960px;height:600px;${style}"><div class="skin" style="clip-path:path('${SHAPE}')"><div class="juice"></div></div>${inside}</div>`
const word = (text: string, size: number, style = '') =>
  `<div class="big" style="left:480px;top:300px;${style}"><span class="ink" style="font-size:${size}px;transform:translate(-50%,-50%)">${text}</span></div>`
const scrap = (i: number, filter: string) => `<div class="scrap" style="left:${(i % 8) * 220}px;top:${(i >> 3) * 200}px;${filtered(filter)}">Soft</div>`

// The sets, each drawn before the next takes its place.
const samples = () => [
  // Pieces and settings, still and moving.
  piece('feedback', word('Blur', 330)) +
    piece('motion', word('Lift', 250, 'rotate:7deg;scale:1.1'), moving('transform,opacity', 'opacity:.6;rotate:4deg')) +
    piece('knob', `<span class="small" style="font-size:22px;left:90px;top:200px">amount</span>${word('0.4', 90)}`, 'scale:.3') +
    '<div class="tip here" style="left:300px;top:300px">How far it goes</div>',
  piece('feedback', word('Blur', 330, 'opacity:.5;rotate:7deg;scale:1.1'), 'opacity:.6;rotate:4deg'),
  // blur, then glow and flash.
  BLURS.map((size, i) => scrap(i, `blur(${size}px)`)).join('') + piece('feedback', word('Blur', 330), filtered('blur(12px)')),
  BLURS.map((size, i) => scrap(i, `drop-shadow(0 0 ${size}px ${ORANGE})`)).join('') +
    piece('feedback dark', word('Glow', 330, filtered(`drop-shadow(0 0 40px ${ORANGE})`))) +
    piece('feedback', word('Flash', 300), filtered('brightness(1.5)')),
  // The things on the pieces, which are mostly drawings: still, moving, tipped, turned over, blurred and lit.
  `<div class="demo" style="left:40px;top:20px"><div class="scene" style="--em:30px;--wide:30">${Art.basket}<div class="glass-of" style="${moving('transform', 'rotate:20deg')}">${Art.glass()}</div>${Art.speaker}${Art.bell}</div></div>` +
    `<div class="demo" style="left:40px;top:360px"><div class="scene" style="--em:30px;--wide:30"><div class="door"><div class="sign" style="${moving('transform', 'transform:rotateY(30deg)')}"><b>Closed</b><b>Open</b></div></div>` +
    `<div class="notice" style="${filtered('blur(8px)')}">${Art.slice(Art.RUBY)}<b>Order 42</b></div><div class="big-button" style="${filtered(`drop-shadow(0 0 30px ${ORANGE})`)}">Squeeze</div></div></div>` +
    `<div class="demo" style="left:40px;top:680px"><div class="scene" style="--em:30px;--wide:30"><div class="picture" style="${moving('clip-path', 'clip-path:inset(20%)')}">${Art.glass(Art.LIME)}</div><div class="track"><progress max="1" value=".5"></progress></div><span class="hop css go">${Art.slice(Art.LIME)}</span></div></div>`,
  // vignette and screenFlash, a sound's ring, draw's pen, and what roll clips.
  `<div class="wash" style="background:radial-gradient(transparent 55%,${PLUM});${moving('opacity', 'opacity:.6')}"></div>` +
    `<div class="wash" style="background:#fff;${moving('opacity', 'opacity:.4')}"></div>` +
    '<div class="ringlet" style="left:500px;top:400px"></div>' +
    `<svg class="pen" style="stroke:${PLUM};stroke-width:6"><path d="${SHAPE}" style="stroke-dasharray:900 4000;stroke-dashoffset:200"/></svg>` +
    piece('feedback', `<div class="column"><div style="${moving('transform', 'translate:0 40%')}">3<br>4</div></div>`, 'clip-path:inset(0 30% 0 0)'),
]

// One layer over the whole page.
const layer = (className: string) => document.body.appendChild(Object.assign(document.createElement('div'), { className }))

// Goes through the sets and settles once the page is drawing on time again. Nothing that goes wrong here may keep
// the page from starting.
export function rehearse(): Promise<void> {
  const sheet = layer('rehearsal'), curtain = layer('curtain'), sign = layer('waiting')
  sheet.inert = true
  sheet.setAttribute('aria-hidden', 'true')
  curtain.style.opacity = String(CURTAIN)
  sign.setAttribute('aria-busy', 'true')
  sign.innerHTML = '<span role="status">Squeezing</span>'
  const sets = samples(), started = performance.now()
  let calm = 0, last = started, long = 0, paper
  return new Promise<void>((done, fail) => {
    const next = (now) => {
      try {
        const before = long
        long = now - last
        last = now
        calm = long < Math.max(ON_TIME, before * STEADY) ? calm + 1 : 0
        if ((!paper || calm >= CALM) && sets.length) {
          sheet.innerHTML = sets.shift()
          paper ??= J.play('confetti(12) sparks(12) burst(12)', sheet)
          calm = 0
        }
        const over = (calm >= CALM && !sets.length) || now - started > LONGEST
        if (over) sign.removeAttribute('aria-busy')
        // The sign, once up, stays long enough to be read.
        if (!over || sign.hasAttribute('data-juice-waiting')) return requestAnimationFrame(next)
        performance.measure('rehearsal', { start: started })
        done()
      } catch (error) {
        fail(error)
      }
    }
    J.attach(sign, 'patience', { patience: QUIET, min: SAID })
    requestAnimationFrame(next)
  })
    .catch((error) => console.warn('The rehearsal stopped early.', error))
    .then(() => {
      paper?.stop()
      sheet.remove()
      sign.remove()
      // The paper is wiped on the next frame, so the curtain hides it until the one after.
      return new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => {
        curtain.remove()
        done()
      })))
    })
}
