// The guard on code typed into the docs: a loop that never ends is stopped, and everything else runs as it was written.
import { describe, expect, it, vi } from 'vitest'
import { going, guard } from '../../site/src/play/guard'

// Runs guarded code as a function's body.
const run = (code: string) => new Function('RUNNING', guard(code))({ going })

describe('guard', () => {
  it.each([
    ['while', 'while (true) {}'],
    ['do', 'let n = 0; do { n++ } while (true)'],
    ['for with no end', 'for (;;) {}'],
    ['for that never gets there', 'for (let i = 0; i < 5; ) {}'],
    ['a loop inside a loop', 'for (let i = 0; i < 2; i++) { while (true) {} }'],
    ['a loop with no braces', 'while (true);'],
  ])('stops %s', (_, code) => {
    // A millisecond goes by each time a loop asks what time it is
    let now = 1
    vi.spyOn(performance, 'now').mockImplementation(() => now++)
    vi.useFakeTimers({ toFake: ['setTimeout'] })
    expect(() => run(code)).toThrow('never ends')
    vi.runAllTimers()
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it.each([
    ['counts', 'let sum = 0; for (let i = 0; i < 4; i++) sum += i; return sum', 6],
    ['walks a list', 'let sum = 0; for (const n of [1, 2, 3]) sum += n; return sum', 6],
    ['walks an object', "let all = ''; for (const k in { a: 1, b: 2 }) all += k; return all", 'ab'],
    ['keeps a condition with commas in it', 'let i = 0; while (i++, i < 5) {} return i', 5],
    ['keeps semicolons in a string', "let n = 0; for (let s = ';;'; n < 2; n++) s += ';'; return n", 2],
    ['runs a do loop', 'let n = 0; do n++; while (n < 3); return n', 3],
  ])('%s as before', (_, code, answer) => {
    expect(run(code)).toBe(answer)
  })

  it.each(["'while (true) {}'", '"for (;;) {}"', '`while (x)`', '/while (x)/', '// while (true) {}', '/* for (;;) */', 'list.for(1)', 'awhile (1)'])('leaves %s alone', (code) => {
    expect(guard(code)).toBe(code)
  })
})
