// The emitter the three particle juices share: particles thrown from a point, stepped on the clock and drawn on
// one canvas over the page, which is there only while particles are and for a moment after.
import { clock } from '../../../core/clock.js'
import { config } from '../../../core/config.js'
import type { Handle, Num, PlayContext } from '../../../core/registry.js'
import { emitPoint } from '../../point.js'

export interface ParticleParams {
  count: number
  /** px a second. */
  speed: Num
  /** Degrees; -90 points up. */
  angle: number
  /** Degrees: the whole width of the cone. */
  spread: number
  /** px a second, every second. */
  gravity: number
  /** The share of speed lost each second, as a rate. */
  drag: number
  /** ms. */
  life: Num
  /** px. */
  size: Num
  shape: 'circle' | 'square' | 'line' | 'strip'
  /** 'auto' takes the target's colour; otherwise CSS colours, written `#f26b4e,#1f6f78` in an attribute. */
  colors: string | string[]
  at: 'pointer' | 'center'
}

/** One emission: how many of its particles are alive, and the end of its handle. */
interface Emission {
  live: number
  done(): void
}

/** One particle: px, px a second, degrees and degrees a second, ms. */
export interface Particle {
  x: number
  y: number
  vx: number
  vy: number
  rotation: number
  spin: number
  /** How far a strip has turned over, and how fast. */
  flip: number
  flipRate: number
  size: number
  color: string
  age: number
  life: number
  gravity: number
  drag: number
  shape: string
  /** What is left of its opacity and size: 1 until its fade begins. */
  fade: number
  emission?: Emission
}

// The share of a particle's life over which it fades and shrinks away.
const FADE_SHARE = 0.3
// The sharpest backing store the canvas gets, in device pixels per CSS pixel.
const MAX_PIXEL_RATIO = 2
// Real time the empty canvas stays after the last particle, so a quick next emission reuses it.
const CANVAS_IDLE_MS = 1000
// The fastest each shape turns, either way, in degrees a second. A circle does not turn.
const SPINS: Record<string, number> = { square: 360, strip: 720 }
// How fast a strip turns over, either way, in degrees a second.
const FLIP_RATE = 720
// A strip's height as a share of its size, and a line's thickness in px.
const STRIP_SHARE = 0.4
const LINE_PX = 2
const DEGREE = Math.PI / 180
// A computed colour with no alpha: the target has no background of its own.
const TRANSPARENT = /^transparent$|[,/]\s*0\)$/
// A comma outside brackets, which separates one colour from the next.
const BETWEEN_COLOURS = /,(?![^(]*\))/

/** Every live particle on the page, oldest first. */
export const particles: Particle[] = []
let canvas: HTMLCanvasElement | undefined
let stop: (() => void) | undefined
let backing = ''
let idle = 0

// The answer to a pause that needs none.
function noop(): void {}

// One particle's own value: the number, or one rolled from a [min, max] pair. A plain number draws nothing.
function roll(value: Num, rand: () => number): number {
  return Array.isArray(value) ? value[0] + rand() * (value[1] - value[0]) : value
}

// A particle `dt` ms later: gravity adds to its velocity, drag takes away a share of it that does not depend on
// the frame rate, then it moves, turns and turns over. In the last FADE_SHARE of its life its opacity and size
// ease out to nothing.
export function step(q: Particle, dt: number): Particle {
  const s = dt / 1000
  const keep = Math.exp(-q.drag * s)
  const vx = q.vx * keep
  const vy = (q.vy + q.gravity * s) * keep
  const age = q.age + dt
  const left = Math.min(Math.max((q.life - age) / (q.life * FADE_SHARE), 0), 1)
  return {
    ...q,
    vx,
    vy,
    x: q.x + vx * s,
    y: q.y + vy * s,
    rotation: q.rotation + q.spin * s,
    flip: q.flip + q.flipRate * s,
    age,
    fade: left * left,
  }
}

// The colours to throw: the target's own background, or its text colour when it has none, for 'auto';
// otherwise the colours given, split on the commas between them, so `rgb(1, 2, 3),#fff` is two.
export function colorsOf(el: Element, colors: string | string[]): string[] {
  if (Array.isArray(colors)) return colors
  if (colors != 'auto') return colors.split(BETWEEN_COLOURS).map((color) => color.trim())
  const style = getComputedStyle(el)
  return [TRANSPARENT.test(style.backgroundColor) ? style.color : style.backgroundColor]
}

// Counts one particle of an emission gone, ending the emission's handle with its last.
function gone(q: Particle): void {
  if (!--q.emission!.live) q.emission!.done()
}

// Draws one particle about its centre: a circle, a square or strip turned by its rotation (a strip also turned
// over), or a line along the way it is going.
function draw(g: CanvasRenderingContext2D, q: Particle, ratio: number): void {
  const size = q.size * q.fade
  g.globalAlpha = q.fade
  g.fillStyle = q.color
  g.setTransform(ratio, 0, 0, ratio, q.x * ratio, q.y * ratio)
  if (q.shape == 'circle') {
    g.beginPath()
    g.arc(0, 0, size / 2, 0, 2 * Math.PI)
    g.fill()
  } else {
    g.rotate(q.shape == 'line' ? Math.atan2(q.vy, q.vx) : q.rotation * DEGREE)
    if (q.shape == 'strip') g.scale(1, Math.cos(q.flip * DEGREE))
    const tall = q.shape == 'line' ? LINE_PX : q.shape == 'strip' ? size * STRIP_SHARE : size
    g.fillRect(-size / 2, -tall / 2, size, tall)
  }
}

// One clock frame. Once no particle has been left for CANVAS_IDLE_MS of real time, the canvas goes and the
// clock is let go. Otherwise it fits the canvas to the viewport when that has changed, steps every particle on
// the clock's scaled time, so a freeze holds them, and draws the living.
function frame(dt: number, _now: number, unscaled: number): void {
  if (particles.length) idle = 0
  else if ((idle += unscaled) >= CANVAS_IDLE_MS) {
    canvas!.remove()
    canvas = undefined
    stop!()
    stop = undefined
    return
  }
  const { clientWidth: width, clientHeight: height } = document.documentElement
  const ratio = Math.min(devicePixelRatio, MAX_PIXEL_RATIO)
  const size = `${width} ${height} ${ratio}`
  if (size != backing) {
    backing = size
    canvas!.width = width * ratio
    canvas!.height = height * ratio
  }
  let n = 0
  for (const q of particles) {
    const next = step(q, dt)
    if (next.age < next.life) particles[n++] = next
    else gone(q)
  }
  particles.length = n
  const g = canvas!.getContext('2d')
  if (g) {
    g.setTransform(1, 0, 0, 1, 0, 0)
    g.clearRect(0, 0, canvas!.width, canvas!.height)
    for (const q of particles) draw(g, q, ratio)
  }
}

// Puts the canvas on the page, making it if the last one went, and keeps the clock running for it. It is fixed
// over the viewport, hidden from readers and the pointer, at the configured z-index.
function show(): void {
  if (!canvas) {
    canvas = document.createElement('canvas')
    canvas.setAttribute('aria-hidden', 'true')
    backing = ''
  }
  canvas.style.cssText = `position:fixed;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:${config().zIndex}`
  if (!canvas.isConnected) document.body.append(canvas)
  idle = 0
  stop ??= clock.add(frame, 'read')
}

// Takes an emission's particles away at once and ends its handle.
function clear(emission: Emission): void {
  let n = 0
  for (const q of particles) if (q.emission != emission) particles[n++] = q
  particles.length = n
  emission.done()
}

// Throws `count` particles (rounded up) from the target's point, now or after the delay, each in its own
// direction inside the cone, with its own speed, life and size from their ranges and a colour of its own from
// the list. Past config.maxParticles the oldest on the page go first. The handle finishes when the last of these
// dies; stopping or finishing it takes them away at once. Its rate, pause and play do nothing: time reaches
// particles through the clock.
export function emit(ctx: PlayContext, p: ParticleParams): Handle | void {
  // Throws the particles and returns the handle that ends with them.
  const start = () => {
    const count = Math.ceil(p.count)
    if (!(count > 0)) return
    const [x, y] = emitPoint(ctx, p.at)
    const colors = colorsOf(ctx.el, p.colors)
    const emission: Emission = { live: count, done: noop }
    const finished = new Promise<void>((resolve) => (emission.done = resolve))
    for (let i = 0; i < count; i++) {
      const angle = (p.angle + (ctx.rand() - 0.5) * p.spread) * DEGREE
      const speed = roll(p.speed, ctx.rand)
      particles.push({
        x: x!,
        y: y!,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        rotation: 0,
        spin: (ctx.rand() * 2 - 1) * (SPINS[p.shape] ?? 0),
        flip: 0,
        flipRate: p.shape == 'strip' ? (ctx.rand() * 2 - 1) * FLIP_RATE : 0,
        size: roll(p.size, ctx.rand),
        color: colors[Math.floor(ctx.rand() * colors.length)]!,
        age: 0,
        life: roll(p.life, ctx.rand),
        gravity: p.gravity,
        drag: p.drag,
        shape: p.shape,
        fade: 1,
        emission,
      })
    }
    for (const q of particles.splice(0, particles.length - config().maxParticles)) gone(q)
    show()
    const end = () => clear(emission)
    return { finished, cancel: end, finish: end, pause: noop, play: noop, playbackRate: 1 }
  }
  return ctx.delay ? ctx.after(start) : start()
}
