// The engine proofs, run in Chromium, Firefox and WebKit. Each proof lives on the playground's
// proofs page and returns its measurements; a browser release that breaks one fails here.
import { expect, test } from '@playwright/test'
import type { ProofName } from '../../playground/proofs/proofs.js'

const PROOFS: [ProofName, string][] = [
  ['writer', 'proof 1: written translate, rotate and scale compose with additive animations'],
  ['stacking', 'proof 3: additive animations stack on an authored transform'],
  ['baked', 'proof 4: a spring baked to linear() follows the closed form'],
  ['freeze', 'proof 5: playback rate 0 freezes every animation without drift'],
  ['reverse', 'proof 6: reverse() from a midpoint is continuous and ends at the authored state'],
  ['timer', 'proof 7: a targetless animation works as a timer'],
  ['become', 'proof 8: a named element inside a moving one is drawn at its own wanted box every frame'],
]

for (const [name, title] of PROOFS) {
  test(title, async ({ page }, testInfo) => {
    await page.goto('/proofs/')
    const checks = await page.evaluate((proof) => window.juiceProofs[proof](), name)
    // The measurements travel with the run, so a report shows each engine's figures and not only a pass.
    await testInfo.attach('checks', { body: JSON.stringify(checks), contentType: 'application/json' })
    expect(checks.length).toBeGreaterThan(0)
    for (const check of checks) {
      expect
        .soft(Math.abs(check.actual - check.expected), `${check.label}: measured ${check.actual}, expected ${check.expected}`)
        .toBeLessThanOrEqual(check.tolerance)
    }
  })
}
