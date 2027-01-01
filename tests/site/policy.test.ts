// The policy each built page carries: its own inline scripts are allowed by hash, and nothing else but the visitor count is.
import { describe, expect, it } from 'vitest'
import { policyOf, withPolicy } from '../../site/policy.mjs'

// The hash worked out the way a browser gives it, apart from how the build does.
const hashOf = async (code: string) => `'sha256-${btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(code)))))}'`
const FILES = "script-src 'self' https://static.cloudflareinsights.com"
const REST = "; object-src 'none'; base-uri 'none'"

describe('policyOf', () => {
  it('allows only files of this site and the visitor count on a page with no inline script', () => {
    expect(policyOf('<p>Words</p><script type="module" src="/a.js"></script>')).toBe(`${FILES}${REST}`)
  })

  it('allows each inline script once, by its hash, and leaves out data', async () => {
    const html = '<script>one()</script><script type="module">two()</script><script>one()</script><script type="application/json" id="x">{"a":1}</script>'
    expect(policyOf(html)).toBe(`${FILES} ${await hashOf('one()')} ${await hashOf('two()')}${REST}`)
  })

  it('takes the hash as a browser does, with every line end a line feed', async () => {
    expect(policyOf('<script>\r\none()\r\n</script>')).toBe(`${FILES} ${await hashOf('\none()\n')}${REST}`)
  })
})

describe('withPolicy', () => {
  it('puts the policy before anything that could run', () => {
    const html = withPolicy('<head><meta charset="utf-8"><script>one()</script></head>')
    expect(html.indexOf('Content-Security-Policy')).toBeLessThan(html.indexOf('<script>'))
  })

  it('refuses a page it cannot place the policy in', () => {
    expect(() => withPolicy('<head><script>one()</script></head>')).toThrow('charset')
  })
})
