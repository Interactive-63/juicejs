// Two pieces side by side with one slanted seam between them: the shape of every example and of the project files.
import { $$ } from './page'

type Point = [x: number, y: number]

// The width of the gap, and how far each end of it leans, px: upright between two pieces side by side, and flat.
const SEAM = 6, SLANT = 9, SLANT_FLAT = 5

/** A polygon as a path, with each of its corners rounded off by its own amount. */
export function rounded(points: Point[], radii: number[]): string {
  const n = points.length
  const sides = points.map((p, i) => {
    const towards = (q: Point) => {
      const share = Math.min(radii[i]! / Math.hypot(q[0] - p[0], q[1] - p[1]), 0.5)
      return [p[0] + (q[0] - p[0]) * share, p[1] + (q[1] - p[1]) * share].map((v) => v.toFixed(1))
    }
    return `${i ? 'L' : 'M'}${towards(points[(i + n - 1) % n]!)}Q${p.map((v) => v.toFixed(1))} ${towards(points[(i + 1) % n]!)}`
  })
  return `${sides.join('')}Z`
}

/** Keeps the seam drawn between the two halves of a pair. With `cut`, what the second half shows is cut to its own piece. */
export function seamed(pair: HTMLElement, first: HTMLElement, second: HTMLElement, { signal, cut = false }: { signal: AbortSignal; cut?: boolean }): void {
  const [one, two] = $$<SVGPathElement>(':scope > .skin path', pair)
  const draw = () => {
    const w = pair.offsetWidth, h = pair.offsetHeight
    if (!w) return
    const stacked = second.offsetTop >= first.offsetTop + first.offsetHeight - 1, half = SEAM / 2
    const at = stacked ? first.offsetTop + first.offsetHeight : first.offsetLeft + first.offsetWidth
    const lean = stacked ? SLANT_FLAT : SLANT
    const near: Point[] = stacked ? [[0, 0], [w, 0], [w, at - half - lean], [0, at - half + lean]] : [[0, 0], [at - half + lean, 0], [at - half - lean, h], [0, h]]
    const far: Point[] = stacked ? [[0, at + half + lean], [w, at + half - lean], [w, h], [0, h]] : [[at + half + lean, 0], [w, 0], [w, h], [at + half - lean, h]]
    const corners = stacked ? [16, 12, 30, 26] : [14, 34, 28, 18]
    one.setAttribute('d', rounded(near, stacked ? [26, 30, 12, 16] : [28, 14, 18, 12]))
    two.setAttribute('d', rounded(far, corners))
    if (cut) second.style.clipPath = `path('${rounded(far.map(([x, y]) => [x - second.offsetLeft, y - second.offsetTop]), corners)}')`
  }
  const watch = new ResizeObserver(draw)
  watch.observe(pair)
  watch.observe(first)
  signal.addEventListener('abort', () => watch.disconnect())
}
