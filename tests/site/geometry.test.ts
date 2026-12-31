// The crate's geometry: shares that fill the box, areas that come out as asked for, the quick version of the sum that
// agrees with the plain one, and names that fit inside their pieces.
import { describe, expect, it } from 'vitest'
import { fit, middle, piece, relax, settled, share, starve, weigh } from '../../site/src/crate/geometry'
import type { Box, Site } from '../../site/src/crate/types'

const BOX: Box = { l: 0, t: 0, r: 1600, b: 800 }
const WHOLE = 1600 * 800

// A crate of pieces in the same places every time, each asking for a different area.
function crate(count: number): Site[] {
  let seed = 7
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  return Array.from({ length: count }, () => ({ x: random() * BOX.r, y: random() * BOX.b, w: weigh(WHOLE / count), area: 1 + random() * 3 }))
}

describe('share', () => {
  it('shares out the whole box and no more', () => {
    const sites = crate(55)
    const total = sites.reduce((sum, _, i) => sum + middle(share(sites, i, BOX)).area, 0)
    expect(total).toBeCloseTo(WHOLE, 3)
  })

  it('leaves the gap between two pieces', () => {
    const sites: Site[] = [{ x: 400, y: 400, w: 0 }, { x: 1200, y: 400, w: 0 }]
    const [left, right] = sites.map((_, i) => share(sites, i, BOX, 8).map((corner) => corner.x))
    expect(Math.max(...left!)).toBeCloseTo(796)
    expect(Math.min(...right!)).toBeCloseTo(804)
  })
})

describe('settled', () => {
  it('gives the same area and middle as working the share out', () => {
    const sites = crate(55), found = { area: 0, x: 0, y: 0 }
    const [X, Y, W] = (['x', 'y', 'w'] as const).map((key) => Float64Array.from(sites, (site) => site[key])) as [Float64Array, Float64Array, Float64Array]
    sites.forEach((_, i) => {
      settled(i, X, Y, W, BOX, found)
      const plain = middle(share(sites, i, BOX))
      expect(found.area).toBeCloseTo(plain.area, 4)
      if (plain.area > 1) {
        expect(found.x).toBeCloseTo(plain.x, 4)
        expect(found.y).toBeCloseTo(plain.y, 4)
      }
    })
  })
})

describe('relax', () => {
  it('brings each piece near the area it asks for', () => {
    const sites = relax(crate(55), BOX, 80), asked = sites.reduce((sum, site) => sum + site.area!, 0)
    sites.forEach((site, i) => {
      const want = (site.area! * WHOLE) / asked
      expect(Math.abs(middle(share(sites, i, BOX)).area / want - 1)).toBeLessThan(0.1)
    })
  })

  it('keeps a pinned piece where it is held', () => {
    const pin = { x: 800, y: 340 }, sites = crate(20)
    sites[0] = { ...sites[0]!, area: 30, pin }
    relax(sites, BOX, 40)
    expect(sites[0]).toMatchObject(pin)
  })
})

describe('piece', () => {
  it('has room for a name at the size fit() gives, inside every side', () => {
    const sites = relax(crate(55), BOX, 80)
    sites.forEach((_, i) => {
      const shape = piece(sites, i, BOX)!, by = fit(shape, 200, 70)
      expect(by).toBeGreaterThan(0)
      for (const { a, b, d } of shape.lines) {
        const reach = a * shape.x + b * shape.y + (Math.abs(a) * 200 * by + Math.abs(b) * 70 * by) / 2
        expect(reach).toBeLessThanOrEqual(d + 1e-6)
      }
    })
  })
})

describe('starve', () => {
  it('gives a weight that leaves a piece on its way out no room', () => {
    const sites = relax(crate(20), BOX, 40), point = { x: 700, y: 300 }
    expect(share([{ ...point, w: starve(point, sites, BOX) }, ...sites], 0, BOX)).toHaveLength(0)
  })
})
