// Code in the docs that is only read, never run.
export const CODES: Record<string, string> = {
  marked: `<script>
  const page = document.documentElement
  page.classList.add('js')
  addEventListener('load', () => {
    if (!window.juice) page.classList.remove('js')
  })
</script>`,
  hide: `.js [juice-inview]:not([data-juice-seen]) {
  opacity: 0;
}`,
  ask: `Use Juice JS (@interactive-63/juicejs on npm) for the movement on this page. Read node_modules/@interactive-63/juicejs/REFERENCE.md first and only use the juices and settings that are in it.

Put every juice you use in use() in my juice.js file. When you are done, open the page and fix anything the console says that starts with [juicejs].`,
  data: `import { play } from '@interactive-63/juicejs'

play([
  { type: 'pop', amount: 0.3 },
  { type: 'pause', duration: 200 },
  { type: 'burst', count: 20 },
], button)`,
  feel: `import { feel } from '@interactive-63/juicejs'

feel({
  // Quicker and bouncier under the finger
  press: { response: 300, bounce: 0.5 },
  // Panels with no bounce at all, written the short way
  open: '420 0',
})`,
  less: `import { config } from '@interactive-63/juicejs'

config({ reducedMotion: 'on' })  // 'auto' again when you are done`,
  config: `import { config } from '@interactive-63/juicejs'

config({ maxParticles: 150, zIndex: 50 })`,
  boxed: `import { box } from '@interactive-63/juicejs/box'

box({
  button: { press: '', hover: 'lift' },  // buttons do this instead
  field: false,                          // fields are left alone
})`,
  loop: `import { play } from '@interactive-63/juicejs'

const run = play('pulse', dot)

run.stop()      // now
run.finish()    // hurries to its end
run.pause()     // and run.play() carries on
await run.finished`,
  later: `import { attach } from '@interactive-63/juicejs'

// The page is watched, so writing the attribute is enough
card.setAttribute('juice-drag', 'x')
card.removeAttribute('juice-drag')

// The same with a way to take it off again
const takeOff = attach(card, 'drag', { axis: 'x' })
takeOff()`,
  types: `import { use, type FiredDef } from '@interactive-63/juicejs'

const nod: FiredDef<{ angle: number }> = {
  name: 'nod',
  kind: 'fired',
  defaults: { angle: 6, duration: 300 },
  args: ['angle'],
  scales: ['angle'],
  reduced: 'reduce',
  play: (ctx, p) => ctx.animate([{}, { transform: \`rotate(\${p.angle}deg)\` }, {}]),
}
use(nod)`,
  maths: `// response is in seconds here
stiffness = (2 * Math.PI / response) ** 2
damping   = 4 * Math.PI * (1 - bounce) / response

// so each spring follows
acceleration = -stiffness * (x - target) - damping * velocity`,
}
