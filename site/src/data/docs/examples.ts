// The code of every example that runs in the docs. What is shown is what runs beside it. Script is written as npm has it,
// and markup.ts turns it into the script tag's form.

/** One piece of code an example can show, in the parts a page is made of. */
export interface Sample {
  /** What the choice is called, where an example has more than one. */
  name?: string
  html?: string
  css?: string
  js?: string
  /** The part shown first, when that is not the HTML. */
  open?: 'html' | 'css' | 'js'
  /** The room its result needs, px. */
  tall?: number
  /** Whether it plays by itself, so needs a button to see it again. */
  again?: boolean
}

export const EXAMPLES: Record<string, Sample> = {
  first: {
    html: `<button juice-press juice-click="pop">
  Save
</button>`,
  },

  // When it plays
  click: { name: 'On a click', html: `<button juice-click="pop">Save</button>` },
  hover: { name: 'On hover', html: `<button juice-hover="lift(-8)">Point at me</button>` },
  row: { tall: 234, name: 'A row on arrival', again: true, html: `<ul juice-inview="enter(target:children, stagger:120)">
  <li>Mango</li>
  <li>Yoghurt</li>
  <li>Ice</li>
</ul>` },
  held: { name: 'While held', html: `<button juice-press="squash(0.2)">Hold me</button>` },
  inview: { name: 'On arrival', again: true, html: `<p juice-inview="enter">I arrive when you scroll to me.</p>` },
  event: {
    name: 'On your own event',
    html: `<button id="add">Add to basket</button>
<b juice-on-added="pop(0.4) burst">Basket</b>`,
    js: `document.querySelector('#add').onclick = () => {
  window.dispatchEvent(new Event('added'))
}`,
  },

  settings: {
    tall: 250,
    html: `<button juice-click="pop(0.3)">Bigger</button>
<button juice-click="shake(8, 500ms)">Longer</button>
<button juice-click="pop(0.2, delay:300)">Later</button>
<button juice-click="wiggle(4..20)">Never the same</button>`,
  },
  together: {
    tall: 250,
    html: `<button juice-click="pop burst">Together</button>
<button juice-click="shake | pop">One then the other</button>
<button juice-click="pop | pause(300) | pop">With a gap</button>`,
  },

  mode: {
    tall: 250,
    html: `<button juice-click="shift(80, duration:500)">There and back</button>
<button juice-click="shift(80, duration:500, mode:from)">Arrives</button>
<button juice-click="shift(80, duration:500, mode:to)">Goes and stays</button>`,
  },

  // On something else
  card: {
    name: 'The card around it',
    html: `<div class="card">
  <b>Mango lassi</b>
  <button juice-click="pop(0.1, target:closest:.card)">
    Pop the card
  </button>
</div>`,
  },
  channel: {
    name: 'By name',
    html: `<b juice-channel="basket">Basket</b>

<button juice-click="wiggle(target:channel:basket)">
  Add to basket
</button>`,
  },

  // Drawn with the reader's own CSS, and heard
  fill: {
    name: 'A fill',
    html: `<button class="clear" juice-hold="success">
  Hold to clear
</button>`,
    css: `.clear {
  background:
    linear-gradient(#9e2a0b, #9e2a0b) no-repeat
      0 0 / calc(var(--juice-progress, 0) * 100%) 100%,
    #c93a14;
}`,
  },
  near: {
    name: 'A glow',
    html: `<button class="lamp" juice-near="160">Come close</button>`,
    css: `.lamp {
  box-shadow: 0 0 0 calc(var(--juice-near) * 18px) #ff9e2c;
}`,
  },
  events: {
    html: `<button id="remove" juice-hold>Hold to remove</button>
<output>Still here</output>`,
    js: `const button = document.querySelector('#remove')
const said = document.querySelector('output')

button.addEventListener('juice:hold', () => {
  said.textContent = 'Gone'
})
button.addEventListener('juice:holdcancel', () => {
  said.textContent = 'Let go too soon'
})`,
  },

  // Ready-made
  blend: {
    open: 'js',
    html: `<button juice-click="order-up">Order</button>`,
    js: `import { define } from '@interactive-63/juicejs'

define('order-up', 'squash(0.2) | pop burst blip(high)')`,
  },
  box: {
    tall: 271,
    open: 'js',
    html: `<form>
  <label>Your name <input required></label>
  <details>
    <summary>Add a note</summary>
    <textarea aria-label="Note"></textarea>
  </details>
  <button>Send</button>
</form>`,
    js: `import { box } from '@interactive-63/juicejs/box'

box()`,
  },

  // From script
  play: {
    open: 'js',
    html: `<button id="save">Save</button>`,
    js: `import { play } from '@interactive-63/juicejs'

const save = document.querySelector('#save')

save.onclick = async () => {
  await play('squash(0.3)', save).finished
  play('burst', save)
}`,
  },
  move: {
    tall: 290,
    name: 'An element',
    open: 'js',
    html: `<div class="field">
  <i class="ball"></i>
  Press anywhere
</div>`,
    js: `import { move } from '@interactive-63/juicejs/motion'

const field = document.querySelector('.field')
const ball = move(document.querySelector('.ball'), 'open')

field.onclick = (event) => {
  ball.to({ x: event.offsetX, y: event.offsetY })
}`,
  },
  spring: {
    tall: 240,
    name: 'Any number',
    open: 'js',
    html: `<button class="glass">Fill it</button>`,
    css: `.glass {
  background: linear-gradient(
    to top,
    #ff9e2c calc(var(--level) * 1%),
    #fffaec 0
  );
}`,
    js: `import { spring } from '@interactive-63/juicejs/motion'

const glass = document.querySelector('.glass')
const level = spring({ response: 700, bounce: 0.5 }, 20)

level.on((value) => glass.style.setProperty('--level', value))
level.set(20)

glass.onclick = () => level.to(level.value > 50 ? 20 : 80)`,
  },
  nod: {
    name: 'Fired',
    open: 'js',
    html: `<button juice-click="nod(14)">Nod</button>`,
    js: `import { use } from '@interactive-63/juicejs'

use({
  name: 'nod',
  kind: 'fired',
  defaults: { angle: 6, duration: 300 },
  args: ['angle'],    // what nod(14) sets
  scales: ['angle'],  // what turning it up or down changes
  reduced: 'reduce',  // plays smaller for less motion
  play: (ctx, p) => ctx.animate([
    {},
    { transform: \`rotate(\${p.angle}deg)\` },
    {},
  ]),
})`,
  },
  sway: {
    name: 'Attached',
    open: 'js',
    html: `<button juice-sway="12">Move your mouse about</button>`,
    js: `import { use } from '@interactive-63/juicejs'

use({
  name: 'sway',
  kind: 'attached',
  layer: 'motion',
  defaults: { angle: 4 },
  args: ['angle'],
  reduced: 'off',  // left out for less motion
  attach(el, p, api) {
    const mover = api.move(el)
    return api.pointer.subscribe(() => {
      const x = api.pointer.x
      const lean = isFinite(x) ? x / innerWidth - 0.5 : 0
      mover.to({ rotate: lean * p.angle })
    })
  },
})`,
  },
  calm: {
    html: `<label><input type="checkbox" id="calm"> Less motion</label>
<button juice-click="pop(0.4)">Pop</button>
<button juice-click="shake(20)">Shake</button>`,
    js: `import { config } from '@interactive-63/juicejs'

document.querySelector('#calm').onchange = (event) => {
  config({ reducedMotion: event.target.checked ? 'on' : 'auto' })
}`,
  },
  sound: {
    html: `<button id="on">Turn sound on</button>
<button juice-click="blip(high)">Blip</button>
<button juice-click="blip(low, slide:0.6)">Bloop</button>`,
    js: `import { config } from '@interactive-63/juicejs'

document.querySelector('#on').onclick = () => {
  config({ sound: true })
}`,
  },
}
