// Presses one letter of the logo flat while it is held and springs it back when it is let go. The shapes are the SVG
// Tweener export's; a Juice JS spring moves its playhead. The same juice as logo/squish.js, which is for plain pages.
import * as J from './juice'

/** The logo's own player, which comes with its artwork. */
declare const SvgTweener: { get(el: Element): any; init(): void }

// Down in about the brand's 90 ms with no bounce. The way back is the juice's own two settings.
const SQUISH_DOWN = { response: 150, bounce: 0 }
// A quick tap still goes this far down before it comes back, so every press is seen.
const FELT = 0.8
// Another letter takes over only once the last one is this near its rest.
const NEAR = 0.04
// The furthest past rest the drawing goes, and how hard the dot lands at the end of the entrance.
const TALLEST = -0.24
const LANDING = 19
// The lettering's slant, for telling which letter is under a press between two of them.
const LEAN = 0.1

J.use({
  name: 'squish',
  kind: 'attached',
  layer: 'intent',
  // Past rest once, then still.
  defaults: { response: 430, bounce: 0.5 },
  args: ['response', 'bounce'],
  reduced: 'off',
  attach(el, up, api) {
    const holder = el.querySelector('[data-svg-tweener]')
    if (!SvgTweener.get(holder)) SvgTweener.init()
    const scene = SvgTweener.get(holder)
    const config = JSON.parse(holder.querySelector('[data-svg-tweener-config]').textContent)
    const marks = Object.fromEntries(config.markers)
    const letters = Object.keys(marks).filter((name) => `${name} flat` in marks)
    const svg = holder.querySelector('svg')
    const middles = letters.map((name) => {
      const box = svg.querySelector<SVGGraphicsElement>(`[id$="-${name}"]`).getBBox()
      return box.x + box.width / 2 + LEAN * (box.y + box.height / 2)
    })
    const squash = api.spring(up)
    let now = letters[0]
    let wanted = now
    let held = false
    let falling = false

    // The letter a press landed on, or the nearest one.
    const under = (event) => {
      const id = event.target.id?.split('-').pop()
      if (id == 'dot') return 'i'
      if (letters.includes(id)) return id
      if (event.clientX == null) return letters[letters.length >> 1]
      const at = new DOMPoint(event.clientX, event.clientY).matrixTransform(svg.getScreenCTM().inverse())
      const far = middles.map((middle) => Math.abs(at.x + LEAN * at.y - middle))
      return letters[far.indexOf(Math.min(...far))]
    }

    // Sends the wanted letter down, once the one before it is out of the way.
    const go = () => {
      falling = Math.abs(squash.value) <= NEAR || now == wanted
      if (falling) now = wanted
      squash.to(falling ? 1 : 0, { spring: SQUISH_DOWN })
    }
    const back = () => {
      falling = false
      squash.to(0, { spring: up })
    }

    const stop = squash.on((value) => {
      scene.seek(marks[now] + Math.min(1, Math.max(TALLEST, value)) * (marks[`${now} flat`] - marks[now]))
      if (now != wanted && Math.abs(value) <= NEAR) go()
      else if (falling && !held && value >= FELT) back()
    })
    const press = (event) => {
      held = true
      wanted = under(event.detail.event)
      go()
    }
    const release = () => {
      held = false
      if (falling && squash.value >= FELT) back()
    }
    // The dot has dropped on to the "i", which takes the weight.
    const land = () => {
      if (Math.abs(scene.currentTime - marks.in) > 1 || held) return
      now = wanted = 'i'
      squash.set(0).to(0, { velocity: LANDING, spring: up })
    }

    const listening: [string, (event?: any) => void][] = [['juice:press', press], ['juice:release', release], ['squish:land', land]]
    listening.forEach(([type, fn]) => el.addEventListener(type, fn))
    scene.seek('in')
    return () => {
      listening.forEach(([type, fn]) => el.removeEventListener(type, fn))
      stop()
      squash.stop()
    }
  },
})

// Plays the logo's entrance: the letters shoot up, and the dot drops back on to the "i".
export function enter(el: Element, rate = 1): void {
  const scene = SvgTweener.get(el.querySelector('[data-svg-tweener]'))
  if (!scene?.playTo) return
  scene.setSpeed(rate)
  scene.seek(0)
  const off = scene.on('pause', () => {
    off()
    // The scene moves to its marker just after it says it has paused.
    queueMicrotask(() => el.dispatchEvent(new CustomEvent('squish:land')))
  })
  scene.playTo('in')
}
