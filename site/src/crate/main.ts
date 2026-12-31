// Starts the crate: sets each part up in the order they need each other, then lays the page out.
import { HOME } from '../data/address'
import { PIECES } from './definitions'
import { answerSplash, makeDemos } from './demos'
import { bounds, keepDrawing, wake } from './drawing'
import { bind } from './juice'
import { sized } from './knobs'
import { measure } from './labels'
import { frame, scatter, solve, vary } from './layout'
import { listenToLine } from './line-field'
import { widen } from './lines'
import { watchMouse } from './mouse'
import { arrange, followAddress, here, route } from './opening'
import { $, find, foot, PHONE, readyPage, root } from './page'
import { makePieces } from './pieces'
import { rehearse } from './rehearsal'
import { listenToSearch, search } from './search'
import { seatLogo, seatWords } from './seats'
import { settle } from './settling'
import { listenToSwitch } from './show-the-juice'
import { enter } from './squish'
import { HUNDRED, state } from './state'
import { listenToLink } from './table'

readyPage()
watchMouse()
makePieces()
makeDemos()
answerSplash()
keepDrawing()
vary()
followAddress()
listenToLine()
listenToLink()
listenToSwitch()
PIECES.forEach(widen)
bind()

// Lays the page out once the faces are in, then lets the pieces close in round the logo.
function start(): void {
  const opened = here() != HOME
  // Every name is measured in both faces now, or the first piece opened would wait for the ones not needed yet.
  for (const { name } of PIECES) ['', 'plain'].forEach((face) => measure(name, face))
  const f = frame()
  scatter(f.box)
  state.home = { box: f.box }
  solve(f)
  if (opened) {
    settle(f, null, 'still')
    route('still')
  } else {
    // Everything begins pushed out to the edges by a clearing as big as the crate.
    settle(f, null, 'still')
    if (f.phone) bounds.t.set(f.box.b - 60)
    else state.clearing.w.set(state.clearing.to.w / HUNDRED + 2600)
    seatWords(f, true)
    seatLogo(f, true)
    settle(f, null, 'arrive')
    enter($('.logo'))
  }
  state.ready = true
  // There is nothing to search until the crate is laid out. What was typed before that counts now.
  listenToSearch()
  if (find.value) search()
  wake()
  // Everything stays hidden until that draw has put it in its place, or it shows for a frame piled in the corner.
  requestAnimationFrame(() => root.classList.remove('still'))
}
Promise.all([document.fonts.load('100px Shrikhand'), document.fonts.load('600 20px Gabarito')]).catch(() => {}).then(rehearse).then(() => requestAnimationFrame(start))

new ResizeObserver(() => state.ready && state.open && foot.offsetHeight != state.laid.footHigh && arrange()).observe(foot)

let width = innerWidth
addEventListener('resize', () => {
  // A phone's address bar sliding away changes only the height, which is left alone there.
  if (!state.ready || (innerWidth == width && innerWidth <= PHONE)) return
  width = innerWidth
  // The line is sized by the window's width, and before the layout since its height counts in it.
  sized()
  arrange()
})
