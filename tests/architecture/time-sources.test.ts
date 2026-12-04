/// <reference types="vite/client" />
// The library takes time only from requestAnimationFrame and document.timeline, so a host can step it frame by frame.
import { describe, expect, it } from 'vitest'

const FORBIDDEN_TIME_SOURCES = ['setTimeout', 'setInterval', 'Date.now', 'performance.now']

const sources = import.meta.glob<string>('../../src/**/*.ts', { query: '?raw', import: 'default', eager: true })

describe('time sources in src', () => {
  it('finds the source files', () => {
    expect(Object.keys(sources).length).toBeGreaterThan(0)
  })

  for (const name of FORBIDDEN_TIME_SOURCES) {
    it(`never uses ${name}`, () => {
      const offenders = Object.keys(sources).filter((path) => (sources[path] as string).includes(name))
      expect(offenders).toEqual([])
    })
  }
})
