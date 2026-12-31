// The line of Juice JS a visitor is shown and copies: its arguments and the attribute it goes in.
import { describe, expect, it } from 'vitest'
import { juices } from '../../site/src/data/juices'
import { attributeOf, LINES, startsAt, write, type Values } from '../../site/src/data/lines'

// A juice by name.
const juice = (name: string) => juices.find((def) => def.name == name)!
// A juice's line with some settings changed from their defaults.
const line = (name: string, set?: Values) => write(juice(name), startsAt(juice(name), set), LINES[name])
// A juice's line as an opened piece first has it.
const opened = (name: string) => write(juice(name), startsAt(juice(name), LINES[name]?.start), LINES[name])

describe('write', () => {
  it('leaves out every setting at its default', () => {
    expect(line('pop')).toBe('pop')
    expect(line('pop', { amount: 0.12 })).toBe('pop')
  })

  it('writes settings without names while they are in the order the juice takes them', () => {
    expect(line('pop', { amount: 0.2 })).toBe('pop(0.2)')
    expect(line('shake', { amp: 10 })).toBe('shake(10)')
  })

  it('names a setting that is not the next one in that order', () => {
    expect(line('pop', { attack: 90 })).toBe('pop(attack:90)')
    expect(line('pop', { amount: 0.2, attack: 90 })).toBe('pop(0.2, attack:90)')
    expect(line('shake', { amp: 10, duration: 500 })).toBe('shake(10, duration:500)')
  })

  it('puts fixed arguments first and names every setting after them', () => {
    expect(line('countUp')).toBe('countUp(55)')
    expect(line('countUp', { duration: 1500 })).toBe('countUp(55, duration:1500)')
  })

  it('puts what plays beside a juice in front of it', () => {
    expect(opened('timeScale')).toBe('burst timeScale(0.2, 900)')
    expect(opened('freeze')).toMatch(/^burst freeze\(.*400\)$/)
  })

  it('writes only the arguments for an attached juice', () => {
    expect(line('near')).toBe('')
    expect(line('near', { radius: 120 })).toBe('120')
    expect(line('follow', { x: 30 })).toBe('x:30')
  })

  it('has no line for call, which takes a function', () => {
    expect(line('call')).toBe('')
  })
})

describe('attributeOf', () => {
  it('plays a fired juice on a click, and lift on a hover', () => {
    expect(attributeOf(juice('pop'))).toBe('juice-click')
    expect(attributeOf(juice('lift'))).toBe('juice-hover')
  })

  it('gives an attached juice its own attribute', () => {
    expect(attributeOf(juice('near'))).toBe('juice-near')
  })

  it('writes call as script, with its delay when it has one', () => {
    expect(attributeOf(juice('call'))).toBe("play([{ type: 'call', fn }], el)")
    expect(attributeOf(juice('call'), { delay: 200 })).toBe("play([{ type: 'call', fn, delay: 200 }], el)")
  })
})
