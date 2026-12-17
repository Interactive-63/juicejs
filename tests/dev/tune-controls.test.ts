// The tuning panel's controls: each feel role's range, a juice setting's control from its key and value, a typed value
// widening a slider, and rounding to a step.
import { describe, expect, it } from 'vitest'
import { feelControl, placesOf, roundTo, settingControl, TIME_ROLES, widen } from '../../src/dev/tune-controls.js'

describe('feel roles', () => {
  it('give a spring role response 50 to 1,500 and bounce -1 to 0.9', () => {
    expect(feelControl('press', 'response')).toEqual({ kind: 'slider', min: 50, max: 1500, step: 1 })
    expect(feelControl('open', 'bounce')).toEqual({ kind: 'slider', min: -1, max: 0.9, step: 0.01 })
  })

  it('give coast, give and lean the Intent ranges', () => {
    expect(feelControl('coast')).toEqual({ kind: 'slider', min: 0, max: 600, step: 5 })
    expect(feelControl('give')).toEqual({ kind: 'slider', min: 0.1, max: 2, step: 0.01 })
    expect(feelControl('lean')).toEqual({ kind: 'slider', min: 0, max: 15, step: 0.5 })
  })

  it('give volume, pitch and intensity their ranges', () => {
    expect(feelControl('volume')).toEqual({ kind: 'slider', min: 0, max: 2, step: 0.05 })
    expect(feelControl('pitch')).toEqual({ kind: 'slider', min: 0.5, max: 2, step: 0.05 })
    expect(feelControl('intensity')).toEqual({ kind: 'slider', min: 0, max: 3, step: 0.05 })
  })

  it.each(['quick', 'slide', 'arrive', 'stagger', 'grace', 'patience'])('give %s 0 to 2,000 ms in tens', (role) => {
    expect(feelControl(role)).toEqual({ kind: 'slider', min: 0, max: 2000, step: 10 })
  })

  it('give nothing for a name that is not a role', () => {
    expect(feelControl('wobble')).toBeUndefined()
  })
})

describe("a juice's own number", () => {
  it('runs from 0 to four times a whole-number default in whole steps', () => {
    expect(settingControl('amp', 6, 6)).toEqual({ kind: 'slider', min: 0, max: 24, step: 1 })
  })

  it('runs in hundredths for a default with a fraction', () => {
    expect(settingControl('amount', 0.5, 0.5)).toEqual({ kind: 'slider', min: 0, max: 2, step: 0.01 })
  })

  it('runs in thousandths for a default under 0.1', () => {
    expect(settingControl('amount', 0.05, 0.05)).toEqual({ kind: 'slider', min: 0, max: 0.2, step: 0.001 })
  })

  it('runs on the side of 0 the default is on', () => {
    expect(settingControl('y', -8, -8)).toEqual({ kind: 'slider', min: -32, max: 0, step: 1 })
  })

  it('measures from the default, not the value being tuned', () => {
    expect(settingControl('amp', 30, 6)).toEqual({ kind: 'slider', min: 0, max: 24, step: 1 })
  })

  it('takes the value for the default when the juice has none', () => {
    expect(settingControl('amp', 10)).toEqual({ kind: 'slider', min: 0, max: 40, step: 1 })
  })

  it('gives a default of 0 the number box alone', () => {
    expect(settingControl('x', 0, 0)).toEqual({ kind: 'number', step: 1 })
  })
})

describe('the settings every juice takes', () => {
  it.each(['delay', 'repeatDelay', 'cooldown'])('give %s 0 to 2,000 ms in tens', (key) => {
    expect(settingControl(key, 100, 0)).toEqual({ kind: 'time', min: 0, max: 2000, step: 10 })
  })

  it('run a time to four times the value when that is larger than 2,000', () => {
    expect(settingControl('delay', 3000)).toEqual({ kind: 'time', min: 0, max: 12000, step: 10 })
  })

  it('let a duration and a stagger name a time role', () => {
    expect(settingControl('duration', 300)).toEqual({ kind: 'time', min: 0, max: 2000, step: 10, roles: TIME_ROLES })
    expect(settingControl('stagger', 'quick')).toEqual({ kind: 'time', min: 0, max: 2000, step: 10, roles: TIME_ROLES })
    expect(settingControl('duration', 'arrive')).toMatchObject({ kind: 'time', roles: ['quick', 'slide', 'arrive', 'stagger'] })
  })

  it('give repeat 0 to 10 with room for Infinity', () => {
    expect(settingControl('repeat', 2)).toEqual({ kind: 'repeat', min: 0, max: 10, step: 1 })
    expect(settingControl('repeat', Infinity)).toEqual({ kind: 'repeat', min: 0, max: 10, step: 1 })
  })

  it('give chance 0 to 1 and intensity 0 to 3', () => {
    expect(settingControl('chance', 0.5)).toEqual({ kind: 'slider', min: 0, max: 1, step: 0.01 })
    expect(settingControl('intensity', 1)).toEqual({ kind: 'slider', min: 0, max: 3, step: 0.05 })
  })
})

describe('values that are not one number', () => {
  it('give a [min, max] pair two number boxes', () => {
    expect(settingControl('amp', [4, 7], 5)).toEqual({ kind: 'pair', step: 1 })
    expect(settingControl('delay', [0, 200])).toMatchObject({ kind: 'pair' })
  })

  it('give true and false a switch', () => {
    expect(settingControl('loop', true)).toEqual({ kind: 'switch' })
  })

  it('give a word a text box', () => {
    expect(settingControl('ease', 'ease-out')).toEqual({ kind: 'text' })
    expect(settingControl('duration', 'long')).toEqual({ kind: 'text' })
  })

  it('show a function and anything else without editing it', () => {
    expect(settingControl('fn', () => {})).toEqual({ kind: 'fixed' })
    expect(settingControl('target', { el: 1 })).toEqual({ kind: 'fixed' })
  })
})

describe('a typed value outside a slider', () => {
  it('widens the slider to hold it', () => {
    const slider = { kind: 'slider', min: 0, max: 24, step: 1 } as const
    expect(widen(slider, 100)).toEqual({ kind: 'slider', min: 0, max: 100, step: 1 })
    expect(widen(slider, -5)).toEqual({ kind: 'slider', min: -5, max: 24, step: 1 })
  })

  it('leaves a value inside it, and a control with no range, alone', () => {
    const slider = { kind: 'slider', min: 0, max: 24, step: 1 } as const
    expect(widen(slider, 10)).toEqual(slider)
    expect(widen({ kind: 'number', step: 1 }, 10)).toEqual({ kind: 'number', step: 1 })
  })
})

describe('rounding to a step', () => {
  it('drops float noise', () => {
    expect(roundTo(0.1 + 0.2, 0.01)).toBe(0.3)
    expect(roundTo(331.0004, 1)).toBe(331)
  })

  it('lands on the step', () => {
    expect(roundTo(237, 10)).toBe(240)
    expect(roundTo(0.126, 0.05)).toBe(0.15)
  })

  it('leaves Infinity alone, and counts a step`s places', () => {
    expect(roundTo(Infinity, 1)).toBe(Infinity)
    expect([placesOf(1), placesOf(0.01), placesOf(0.001), placesOf(0.5)]).toEqual([0, 2, 3, 1])
  })
})
