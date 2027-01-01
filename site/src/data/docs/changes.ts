// A demonstration of every juice, and the ways a reader might change it. Words, settings and defaults are not repeated
// here: they come from the library's own reference.
import type { Sample } from './examples'

/** One way of changing a juice: another line, or the parts of the page it replaces. */
export type Change = string | (Sample & { line?: string })

/** A juice's demonstration. `@@` in its code is where the line of each change goes. */
export interface Shown extends Sample {
  /** Waits to be pressed when a change is picked, since a browser plays no sound before that. */
  quiet?: boolean
  /** The changes by name, the juice as it comes first. */
  lines: Record<string, Change>
}

export const CHANGES: Record<string, Shown> = {
  // ---- Panels and lists ----
  open: {
    html: `<details juice-open>
  <summary>What is in it?</summary>
  <p>Mango, yoghurt and a lot of ice.</p>
</details>`,
    lines: {
      'As it comes': '',
      'Any element': {
        html: `<button id="more">Show more</button>

<div id="panel" juice-open="false">
  <p>Mango, yoghurt and a lot of ice.</p>
</div>`,
        js: `const panel = document.querySelector('#panel')

document.querySelector('#more').onclick = () => {
  const isOpen = panel.getAttribute('juice-open') == 'true'
  panel.setAttribute('juice-open', !isOpen)
}`,
      },
      'A dialog': {
        html: `<button id="ask">Clear the basket</button>

<dialog juice-open>
  <p>Clear everything?</p>
  <form method="dialog">
    <button>Clear it</button>
  </form>
</dialog>`,
        js: `const dialog = document.querySelector('dialog')

document.querySelector('#ask').onclick = () => {
  dialog.showModal()
}`,
      },
      'Bouncier': {
        open: 'js',
        js: `import { feel } from '@interactive-63/juicejs'

// Every panel on the page reads this spring
feel({ open: { response: 500, bounce: 0.45 } })`,
      },
    },
  },
  travel: {
    tall: 354,
    html: `<ul @@>
  <li>Mango</li>
  <li>Yoghurt</li>
  <li>Ice</li>
</ul>
<button id="next">Top one to the bottom</button>
<button id="add">Add one</button>`,
    js: `const list = document.querySelector('ul')

document.querySelector('#next').onclick = () => {
  list.append(list.firstElementChild)
}
document.querySelector('#add').onclick = () => {
  const item = document.createElement('li')
  item.textContent = 'Honey'
  list.prepend(item)
}`,
    lines: { 'As it comes': 'juice-travel', 'One after another': 'juice-travel="70"', 'Bouncier': 'juice-travel="spring:500 0.5"' },
  },
  become: {
    html: `<button class="card" id="small" juice-become="mango">
  Mango
</button>

<div class="card" id="large" juice-become="mango" hidden>
  <b>Mango lassi</b>
  <p>Yoghurt, honey and a lot of ice.</p>
  <button id="back">Back</button>
</div>`,
    css: `[hidden] {
  display: none;
}`,
    js: `const small = document.querySelector('#small')
const large = document.querySelector('#large')

const swap = () => {
  small.hidden = !small.hidden
  large.hidden = !large.hidden
}
small.onclick = swap
document.querySelector('#back').onclick = swap`,
    lines: {
      'As it comes': '',
      'Bouncier': {
        html: `<button class="card" id="small" juice-become="mango, spring:500 0.4">
  Mango
</button>

<div class="card" id="large" juice-become="mango, spring:500 0.4" hidden>
  <b>Mango lassi</b>
  <p>Yoghurt, honey and a lot of ice.</p>
  <button id="back">Back</button>
</div>`,
      },
    },
  },
  smooth: {
    html: `<progress max="100" data-value="20" @@></progress>
<button>Change it</button>`,
    js: `const bar = document.querySelector('progress')

document.querySelector('button').onclick = () => {
  bar.dataset.value = bar.dataset.value == '20' ? '90' : '20'
}`,
    lines: {
      'As it comes': 'juice-smooth',
      'Bouncier': 'juice-smooth="spring:700 0.5"',
      'Slower': 'juice-smooth="spring:1600 0"',
      'Draw it yourself': {
        html: `<div class="bar" data-value="20" juice-smooth></div>
<button>Change it</button>`,
        css: `.bar {
  background: linear-gradient(
    to right,
    #c93a14 calc(var(--juice-value) * 1%),
    #fffaec 0
  );
}`,
        js: `const bar = document.querySelector('.bar')

document.querySelector('button').onclick = () => {
  bar.dataset.value = bar.dataset.value == '20' ? '90' : '20'
}`,
      },
    },
  },
  follow: {
    tall: 290,
    html: `<div class="field">
  <i class="dot" @@></i>
  Move your mouse in here
</div>`,
    lines: {
      'As it comes': 'juice-follow',
      'Beside the mouse': 'juice-follow="x:30, y:30"',
      'Looser': 'juice-follow="spring:900 0.5"',
      'Another element': {
        html: `<div class="field">
  <button class="knob" juice-drag>Drag me</button>
  <i class="dot" juice-follow=".knob, y:-56, spring:800 0.4"></i>
</div>`,
      },
    },
  },

  // ---- Pointer, touch and typing ----
  press: {
    html: `<button @@>Press me</button>`,
    lines: { 'As it comes': 'juice-press', 'Flatter': 'juice-press="squash(0.3)"', 'Gentler': 'juice-press="scale(-0.03)"', 'Pushed down': 'juice-press="shift(0, 8)"' },
  },
  hold: {
    html: `<button class="clear" @@>Hold to clear</button>`,
    css: `.clear {
  background:
    linear-gradient(#9e2a0b, #9e2a0b) no-repeat
      0 0 / calc(var(--juice-progress, 0) * 100%) 100%,
    #c93a14;
}`,
    lines: { 'As it comes': 'juice-hold', 'Something at the end': 'juice-hold="success"', 'Longer': 'juice-hold="success" juice-hold-duration="1500"' },
  },
  drag: {
    html: `<div class="track">
  <button class="knob" @@>Slide me</button>
</div>`,
    css: `/* It is held in by the positioned element around it */
.track {
  position: relative;
}`,
    lines: {
      'Stops at both ends': 'juice-drag="x" juice-snap="start, end"',
      'Stops halfway too': 'juice-drag="x" juice-snap="start, 50%, end"',
      'Stops anywhere': 'juice-drag="x"',
      'Any direction': {
        tall: 290,
        html: `<div class="field">
  <button class="knob" juice-drag="lean:6">Drag me about</button>
</div>`,
        css: `.field {
  position: relative;
}`,
      },
    },
  },
  reorder: {
    tall: 218,
    html: `<ul @@>
  <li tabindex="0">Mango</li>
  <li tabindex="0">Yoghurt</li>
  <li tabindex="0">Ice</li>
</ul>`,
    lines: {
      'As it comes': 'juice-reorder',
      'Bouncier': 'juice-reorder="spring:450 0.5, drop:450 0.5"',
      'By a handle': {
        html: `<ul juice-reorder="handle:.grip">
  <li tabindex="0"><i class="grip"></i> Mango</li>
  <li tabindex="0"><i class="grip"></i> Yoghurt</li>
  <li tabindex="0"><i class="grip"></i> Ice</li>
</ul>`,
      },
      'Side by side': {
        html: `<ul juice-reorder="x">
  <li tabindex="0">Mango</li>
  <li tabindex="0">Honey</li>
  <li tabindex="0">Ice</li>
</ul>`,
        css: `ul {
  display: flex;
  justify-content: center;
}`,
      },
    },
  },
  magnetic: {
    html: `<button @@>Come close</button>`,
    lines: { 'As it comes': 'juice-magnetic', 'Stronger': 'juice-magnetic="0.25"', 'From further away': 'juice-magnetic="0.25, 200, 60"' },
  },
  tilt: {
    html: `<div class="scene">
  <div class="card" @@>Move over me</div>
</div>`,
    css: `/* Without this it looks flat */
.scene {
  perspective: 600px;
}`,
    lines: { 'As it comes': 'juice-tilt', 'Further': 'juice-tilt="25"', 'With a press': 'juice-tilt="16" juice-press' },
  },
  near: {
    html: `<button class="lamp" @@>Come close</button>`,
    css: `.lamp {
  box-shadow: 0 0 0 calc(var(--juice-near) * 18px) #ff9e2c;
}`,
    lines: {
      'As it comes': 'juice-near',
      'From further away': 'juice-near="220"',
      'On your side': {
        html: `<button class="lamp" juice-near="160">Come close</button>`,
        css: `.lamp {
  box-shadow:
    calc(var(--juice-near-x) * 14px)
    calc(var(--juice-near-y) * 14px)
    0 #ff9e2c;
}`,
      },
    },
  },
  edge: {
    html: `<button class="door" juice-edge>Come in from any side</button>`,
    css: `.door {
  position: relative;
  isolation: isolate;
  overflow: hidden;
}
.door::before {
  content: '';
  position: absolute;
  inset: 0;
  z-index: -1;
  background: #2b0f2a;
  clip-path: circle(0);
}
.door[data-juice-in]::before {
  animation: fill 0.45s both;
}
.door[data-juice-out]::before {
  animation: drain 0.45s both;
}
@keyframes fill {
  from { clip-path: circle(0 at var(--in)); }
  to { clip-path: circle(150% at var(--in)); }
}
@keyframes drain {
  from { clip-path: circle(150% at var(--out)); }
  to { clip-path: circle(0 at var(--out)); }
}
.door {
  --in: calc(var(--juice-in-x) * 100%) calc(var(--juice-in-y) * 100%);
  --out: calc(var(--juice-out-x) * 100%) calc(var(--juice-out-y) * 100%);
}`,
    lines: {
      'As it comes': '',
      'A bar that slides': {
        css: `.door {
  position: relative;
  isolation: isolate;
  overflow: hidden;
}
.door::before {
  content: '';
  position: absolute;
  inset: 0;
  z-index: -1;
  background: #2b0f2a;
  transition: translate 0.4s;
}
.door:not([data-juice-in])::before { translate: 0 101%; }
.door[data-juice-out='top']::before { translate: 0 -101%; }
.door[data-juice-out='left']::before { translate: -101% 0; }
.door[data-juice-out='right']::before { translate: 101% 0; }
/* Fills at once for people who ask for less motion */
@media (prefers-reduced-motion: reduce) {
  .door::before {
    transition: none;
  }
}`,
      },
    },
  },
  intent: {
    html: `<button @@>Point at me</button>
<b class="tip">Here is the tip</b>`,
    css: `.tip {
  visibility: hidden;
}
[data-juice-active] + .tip {
  visibility: visible;
}`,
    lines: {
      'At once': 'juice-intent',
      'After a rest': 'juice-intent="400"',
      'A menu that waits': {
        html: `<nav>
  <button juice-intent="controls:#sweet, group:menu">Sweet</button>
  <button juice-intent="controls:#salty, group:menu">Salty</button>
  <b id="sweet">Mango and honey</b>
  <b id="salty">Cumin and salt</b>
</nav>`,
        css: `nav b {
  position: absolute;
  left: 108%;
  top: 30%;
  width: max-content;
  visibility: hidden;
}
nav:has(:nth-child(1)[data-juice-active]) #sweet,
nav:has(:nth-child(2)[data-juice-active]) #salty {
  visibility: visible;
}`,
      },
    },
  },
  linger: {
    tall: 258,
    html: `<button id="send">Send a message</button>
<div id="messages"></div>`,
    js: `const messages = document.querySelector('#messages')

document.querySelector('#send').onclick = () => {
  const note = document.createElement('p')
  note.className = 'note'
  note.textContent = 'Point at me and I wait'
  note.setAttribute('juice-linger', '@@')
  messages.append(note)
}
messages.addEventListener('juice:expire', (event) => {
  event.target.remove()
})`,
    open: 'js',
    lines: {
      'As it comes': '4000',
      'Shorter': '1500',
      'Show the time left': {
        line: '4000',
        css: `.note {
  background: linear-gradient(
    to left,
    #fffaec calc(var(--juice-life) * 100%),
    #ff9e2c 0
  );
}`,
      },
    },
  },
  toward: {
    html: `<div id="steps" juice-toward="1">
  <p class="big">Step 1</p>
</div>
<button id="back">Back</button>
<button id="next">Next</button>`,
    css: `#steps {
  width: 100%;
}
#steps p {
  animation: arrive 0.35s;
}
@keyframes arrive {
  from {
    translate: calc(var(--juice-toward, 1) * 90px);
    opacity: 0;
  }
}
/* Stays put for people who ask for less motion */
@media (prefers-reduced-motion: reduce) {
  #steps p {
    animation: none;
  }
}`,
    js: `const steps = document.querySelector('#steps')
let now = 1

const show = (step) => {
  now = step
  steps.setAttribute('juice-toward', now)
  steps.innerHTML = \`<p class="big">Step \${now}</p>\`
}
document.querySelector('#next').onclick = () => show(now + 1)
document.querySelector('#back').onclick = () => show(now - 1)`,
    lines: {
      'As it comes': '',
      'Up and down': {
        css: `#steps {
  width: 100%;
}
#steps p {
  animation: arrive 0.35s;
}
@keyframes arrive {
  from {
    translate: 0 calc(var(--juice-toward, 1) * 50px);
    opacity: 0;
  }
}
/* Stays put for people who ask for less motion */
@media (prefers-reduced-motion: reduce) {
  #steps p {
    animation: none;
  }
}`,
      },
    },
  },
  quiet: {
    html: `<label>
  At least three letters
  <input required minlength="3" @@>
</label>`,
    css: `[data-juice-verdict='valid'] {
  border-color: #2b0f2a;
}
[data-juice-verdict='invalid'] {
  border-color: #c93a14;
}`,
    lines: { 'As it comes': 'juice-quiet juice-invalid="shake"', 'Sooner': 'juice-quiet="250" juice-invalid="shake"', 'Louder': 'juice-quiet juice-invalid="nope"' },
  },
  patience: {
    html: `<button id="fast">A quick wait</button>
<button id="slow">A slow wait</button>
<i class="spinner" aria-busy="false" @@></i>`,
    css: `.spinner {
  visibility: hidden;
}
.spinner[data-juice-waiting] {
  visibility: visible;
  animation: spin 1s linear infinite;
}
@keyframes spin {
  to { rotate: 1turn; }
}`,
    js: `const spinner = document.querySelector('.spinner')

const wait = (ms) => {
  spinner.setAttribute('aria-busy', 'true')
  setTimeout(() => spinner.setAttribute('aria-busy', 'false'), ms)
}
document.querySelector('#fast').onclick = () => wait(100)
document.querySelector('#slow').onclick = () => wait(1500)`,
    lines: { 'As it comes': 'juice-patience', 'Stays for longer': 'juice-patience="2500"', 'Waits longer first': 'juice-patience="patience:900"' },
  },

  // ---- Move and bounce ----
  pop: {
    html: `<button @@>Pop</button>`,
    lines: { 'As it comes': 'juice-click="pop"', 'Bigger': 'juice-click="pop(0.4)"', 'Bouncier': 'juice-click="pop(0.3, ease:spring(600, 0.2))"', 'Arriving': 'juice-click="pop(-1, mode:from)"' },
  },
  punch: {
    html: `<button @@>Punch</button>`,
    lines: { 'As it comes': 'juice-click="punch"', 'Harder': 'juice-click="punch(24)"', 'From the side': 'juice-click="punch(0, 30)"' },
  },
  squash: {
    html: `<button @@>Squash</button>`,
    lines: { 'As it comes': 'juice-click="squash"', 'Flatter': 'juice-click="squash(0.5, 500)"', 'On the floor': 'juice-click="squash(0.5, anchor:bottom)"', 'From the sides': 'juice-click="squash(0.35, axis:x)"' },
  },
  shake: {
    html: `<button @@>Shake</button>`,
    lines: { 'As it comes': 'juice-click="shake"', 'Harder': 'juice-click="shake(16, 500)"', 'Up and down': 'juice-click="shake(10, axis:y)"', 'Every way': 'juice-click="shake(8, axis:both, rot:5)"' },
  },
  wiggle: {
    html: `<button @@>Wiggle</button>`,
    lines: { 'As it comes': 'juice-click="wiggle"', 'Wider': 'juice-click="wiggle(16)"', 'Longer': 'juice-click="wiggle(8, 1200, cycles:5)"', 'Until you leave': 'juice-hover="wiggle(5, decay:false, repeat:Infinity)"' },
  },
  lift: {
    html: `<button @@>Point at me</button>`,
    lines: { 'As it comes': 'juice-hover="lift"', 'Higher': 'juice-hover="lift(-12)"', 'Bigger too': 'juice-hover="lift(-8, 0.12)"' },
  },
  shift: {
    html: `<button @@>Shift</button>`,
    lines: { 'Sideways': 'juice-click="shift(40)"', 'Up': 'juice-click="shift(0, -40)"', 'Arriving': 'juice-click="shift(-240, mode:from, duration:600, ease:circ)"' },
  },
  rotate: {
    html: `<button @@>Rotate</button>`,
    lines: { 'As it comes': 'juice-click="rotate"', 'Further': 'juice-click="rotate(-30, 500)"', 'All the way round': 'juice-click="rotate(360, 700, mode:from, ease:circ)"', 'While you point': 'juice-hover="rotate(-8)"' },
  },
  scale: {
    html: `<button @@>Scale</button>`,
    lines: { 'As it comes': 'juice-click="scale"', 'Smaller': 'juice-click="scale(-0.25)"', 'Only wider': 'juice-click="scale(x:0.4, y:0)"', 'Until you leave': 'juice-hover="scale(0.05, 900, attack:450, repeat:Infinity)"' },
  },

  // ---- Colour and light ----
  fade: {
    html: `<button @@>Fade</button>`,
    lines: { 'As it comes': 'juice-click="fade"', 'Right out': 'juice-click="fade(0, 600)"', 'Arriving': 'juice-click="fade(0, 800, mode:from)"' },
  },
  tint: {
    html: `<button @@>Tint</button>`,
    lines: { 'As it comes': 'juice-click="tint"', 'Your colour': 'juice-click="tint(#ff9e2c, duration:800)"', 'Only the words': 'juice-click="tint(#ff9e2c, color, duration:800)"' },
  },
  flash: {
    html: `<button @@>Flash</button>`,
    lines: { 'As it comes': 'juice-click="flash"', 'Softer': 'juice-click="flash(0.3)"', 'Longer': 'juice-click="flash(1.2, duration:900)"' },
  },
  flicker: {
    html: `<button @@>Flicker</button>`,
    lines: { 'As it comes': 'juice-click="flicker"', 'Right out': 'juice-click="flicker(0, 1200)"', 'Slower': 'juice-click="flicker(0.2, 2400, rate:1.5)"' },
  },
  blur: {
    html: `<button @@>Blur</button>`,
    lines: { 'As it comes': 'juice-click="blur"', 'Stronger': 'juice-click="blur(16, 600)"', 'Arriving': 'juice-click="blur(14, 700, mode:from) fade(0, 700, mode:from)"' },
  },
  glow: {
    html: `<button @@>Glow</button>`,
    css: `/* It takes the colour of the element's own words */
button {
  background: #ff9e2c;
  color: #2b0f2a;
}`,
    lines: { 'As it comes': 'juice-click="glow"', 'Your colour': 'juice-click="glow(26, #c93a14)"', 'Longer': 'juice-click="glow(34, #c93a14, duration:1400)"' },
  },
  draw: {
    html: `<button @@>
  <svg viewBox="0 0 24 24" width="44" fill="none"
    stroke="currentColor" stroke-width="3">
    <path d="M4 13 9 18 20 6" />
  </svg>
</button>`,
    lines: { 'As it comes': 'juice-click="draw(target:within:path)"', 'Slower': 'juice-click="draw(1400, target:within:path)"', 'Out and in again': `juice-click="draw(mode:to, target:within:path)
  | draw(target:within:path)"` },
  },
  reveal: {
    tall: 211,
    html: `<div class="card"><b>Mango lassi</b></div>
<button @@>Reveal it</button>`,
    lines: { 'From the left': 'juice-click="reveal(target:.card)"', 'From the top': 'juice-click="reveal(top, target:.card)"', 'From the middle': 'juice-click="reveal(center, 900, target:.card)"', 'Closing first': `juice-click="reveal(right, mode:to, target:.card)
  | reveal(left, target:.card)"` },
  },

  // ---- Particles ----
  burst: {
    html: `<button @@>Burst</button>`,
    lines: { 'As it comes': 'juice-click="burst"', 'More': 'juice-click="burst(50)"', 'Upwards': 'juice-click="burst(24, spread:60, speed:300..600)"', 'Your colours': `juice-click="burst(24, size:6..12, colors:'#c93a14,#2b0f2a')"` },
  },
  confetti: {
    html: `<button @@>Confetti</button>`,
    lines: { 'As it comes': 'juice-click="confetti"', 'A handful': 'juice-click="confetti(16)"', 'Wider': 'juice-click="confetti(120, spread:170, speed:200..500)"', 'Your colours': `juice-click="confetti(colors:'#c93a14,#2b0f2a')"` },
  },
  sparks: {
    html: `<button @@>Sparks</button>`,
    lines: { 'As it comes': 'juice-click="sparks"', 'Longer': 'juice-click="sparks(24, size:16..34, life:350..600)"', 'One way': 'juice-click="sparks(16, angle:-90, spread:50)"' },
  },

  // ---- Words and numbers ----
  countUp: {
    html: `<b class="big" id="total">0</b>
<button @@>Count</button>`,
    lines: { 'As it comes': 'juice-click="countUp(1250, target:#total)"', 'Slower': 'juice-click="countUp(1250, 3000, target:#total)"', 'With cents': 'juice-click="countUp(49.95, decimals:2, target:#total)"' },
  },
  roll: {
    html: `<b class="big" id="score">120</b>
<button @@>Roll</button>
<button juice-click="roll('120', target:#score)">Back</button>`,
    lines: { 'As it comes': `juice-click="roll('125', target:#score)"`, 'More digits': `juice-click="roll('1,250', target:#score)"`, 'Bouncier': `juice-click="roll('985', target:#score, ease:spring(700, 0.5))"` },
  },
  scramble: {
    html: `<button @@>Mango lassi</button>`,
    lines: { 'As it comes': 'juice-click="scramble"', 'Slower': 'juice-click="scramble(1800)"', 'Your letters': 'juice-click="scramble(1000, chars:01)"' },
  },
  floatText: {
    html: `<button @@>Add one</button>`,
    css: `/* It takes the colour of the element's own words */
button {
  background: #ff9e2c;
  color: #2b0f2a;
}`,
    lines: { 'As it comes': 'juice-click="floatText"', 'Your words': `juice-click="floatText('Added!')"`, 'Higher': `juice-click="floatText('+10', rise:90, duration:1400)"`, 'In its own attribute': 'juice-click="floatText" juice-text="Saved"' },
  },

  // ---- The whole screen ----
  screenShake: {
    html: `<main juice-channel="screen">
  <div class="card"><b>Your page</b></div>
  <button @@>Shake it</button>
</main>`,
    lines: { 'As it comes': 'juice-click="screenShake"', 'Harder': 'juice-click="screenShake(16, 500)"', 'With a turn': 'juice-click="screenShake(8, 500, rot:3)"' },
  },
  zoom: {
    html: `<main juice-channel="screen">
  <div class="card"><b>Your page</b></div>
  <button @@>Zoom it</button>
</main>`,
    lines: { 'As it comes': 'juice-click="zoom"', 'Closer': 'juice-click="zoom(0.2, 600)"', 'Where you pressed': 'juice-click="zoom(0.3, 600, at:pointer)"' },
  },
  screenFlash: {
    html: `<main juice-channel="screen">
  <div class="card"><b>Your page</b></div>
  <button @@>Flash it</button>
</main>`,
    lines: { 'As it comes': 'juice-click="screenFlash"', 'Your colour': 'juice-click="screenFlash(0.7, #c93a14)"', 'Longer': 'juice-click="screenFlash(0.8, #ff9e2c, duration:900)"' },
  },
  vignette: {
    html: `<main juice-channel="screen">
  <div class="card"><b>Your page</b></div>
  <button @@>Darken it</button>
</main>`,
    lines: { 'As it comes': 'juice-click="vignette"', 'Your colour': 'juice-click="vignette(0.9, #c93a14)"', 'Longer': 'juice-click="vignette(0.9, duration:1800)"' },
  },

  // ---- Sound and vibration ----
  sound: {
    quiet: true,
    html: `<button @@>Plop</button>`,
    js: `import { config, sounds } from '@interactive-63/juicejs'

sounds({ plop: 'plop.wav' })
config({ sound: true })`,
    lines: { 'As it comes': 'juice-click="sound(plop)"', 'Lower': 'juice-click="sound(plop, pitch:0.6)"', 'Quieter': 'juice-click="sound(plop, 0.2)"', 'From the left': 'juice-click="sound(plop, pan:-1)"' },
  },
  blip: {
    quiet: true,
    html: `<button @@>Blip</button>`,
    js: `import { config } from '@interactive-63/juicejs'

config({ sound: true })`,
    lines: { 'As it comes': 'juice-click="blip"', 'Higher': 'juice-click="blip(high)"', 'Falling': 'juice-click="blip(low, 300, slide:0.5)"', 'Rougher': 'juice-click="blip(mid, 160, wave:square)"' },
  },
  vibrate: {
    quiet: true,
    html: `<button @@>Buzz</button>`,
    lines: { 'As it comes': 'juice-click="vibrate"', 'Longer': 'juice-click="vibrate(80)"', 'A pattern': `juice-click="vibrate('40,60,40')"` },
  },

  // ---- Time ----
  freeze: {
    html: `<button @@>Hit me</button>`,
    lines: { 'As it comes': 'juice-click="punch(24) burst freeze(delay:50)"', 'Longer': 'juice-click="punch(24) burst freeze(300, delay:50)"', 'Without it': 'juice-click="punch(24) burst"' },
  },
  timeScale: {
    html: `<button @@>Throw some</button>`,
    lines: { 'As it comes': 'juice-click="burst(30) timeScale"', 'Slower for longer': 'juice-click="burst(30) timeScale(0.1, 1500)"', 'Faster': 'juice-click="burst(30) timeScale(3, 600)"', 'Without it': 'juice-click="burst(30)"' },
  },

  // ---- Classes and callbacks ----
  event: {
    html: `<button @@>Add to basket</button>
<b juice-on-added="pop(0.4) burst">Basket</b>`,
    lines: {
      'As it comes': 'juice-click="event(added)"',
      'A little later': 'juice-click="pop event(added, delay:500)"',
      'Heard by your script': {
        line: 'juice-click="event(added)"',
        html: `<button @@>Add to basket</button>
<output>Nothing yet</output>`,
        js: `document.addEventListener('added', () => {
  document.querySelector('output').textContent = 'Added'
})`,
      },
    },
  },
  toggleClass: {
    html: `<button @@>Press me</button>`,
    css: `button {
  transition: background 0.3s;
}
.on {
  background: #2b0f2a;
}`,
    lines: { 'As it comes': 'juice-click="toggleClass(on)"', 'For a moment': 'juice-click="toggleClass(on, 700)"', 'While you point': 'juice-hover="toggleClass(on)"' },
  },
  setVar: {
    html: `<button @@>Press me</button>`,
    css: `button {
  background: var(--paint, #c93a14);
  transition: background 0.3s;
}`,
    lines: { 'As it comes': 'juice-click="setVar(paint, #2b0f2a)"', 'For a moment': 'juice-click="setVar(paint, #2b0f2a, duration:700)"', 'While you point': 'juice-hover="setVar(paint, #2b0f2a)"' },
  },
  call: {
    open: 'js',
    html: `<button>Save</button>
<output>Not saved</output>`,
    js: `import { play } from '@interactive-63/juicejs'

const button = document.querySelector('button')
const said = document.querySelector('output')
const save = () => (said.textContent = 'Saved')

button.onclick = () => play([
  { type: 'squash', amount: 0.3 },
  { type: 'call', fn: save, delay: 200 },
  { type: 'burst', delay: 200 },
], button)`,
    lines: {
      'As it comes': '',
      'Waiting for it': {
        js: `import { play } from '@interactive-63/juicejs'

const button = document.querySelector('button')
const said = document.querySelector('output')
const wait = (ms) => new Promise((done) => setTimeout(done, ms))

// The run has not finished until what the function returns has
const save = async () => {
  said.textContent = 'Saving'
  await wait(900)
}
button.onclick = async () => {
  await play([{ type: 'call', fn: save }], button).finished
  said.textContent = 'Saved'
  play('burst', button)
}`,
      },
    },
  },
}
