// The docs' addresses: the id after a `#` is read, however it was written.
import { describe, expect, it } from 'vitest'
import { idOf } from '../../site/src/docs/hash'

describe('the id an address names', () => {
  it('is decoded', () => {
    expect(idOf('#less%20motion')).toBe('less motion')
  })

  it('is taken as written when it cannot be decoded', () => {
    expect(idOf('#100%')).toBe('100%')
  })
})
