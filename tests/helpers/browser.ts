// Opening a fixture page and finding things on it, shared by the browser specs.
import type { Page } from '@playwright/test'

// What a fixture page with a stage puts on the window.
interface StageLibrary {
  bind(): () => void
  config(options: { clock: 'manual' }): void
  frames(count: number): Promise<void>
}

// Opens a page once it says it is ready. What it throws and warns is collected for the test to check.
// `rejections` raises an unhandled rejection as a page error.
export async function openPage(page: Page, path: string, { rejections = false } = {}): Promise<{ errors: string[]; warnings: string[] }> {
  const errors: string[] = []
  const warnings: string[] = []
  page.on('pageerror', (error) => errors.push(String(error)))
  page.on('console', (message) => void (message.type() == 'warning' && warnings.push(message.text())))
  await page.goto(path)
  await page.waitForSelector('body[data-ready]')
  if (rejections) {
    await page.evaluate(() =>
      window.addEventListener('unhandledrejection', (event) => {
        throw new Error(`Unhandled rejection: ${String(event.reason)}`)
      }),
    )
  }
  return { errors, warnings }
}

// Opens a fixture, writes the markup into its stage, runs the setup code and binds, then waits `frames` frames.
// `global` names the fixture's library on the window. Page errors are kept on the page for an afterEach to check.
export async function openStage(
  page: Page,
  { path, global, frames, manualClock = false }: { path: string; global: string; frames: number; manualClock?: boolean },
  html: string,
  setup: string,
): Promise<void> {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  ;(page as Page & { errors?: string[] }).errors = errors
  await page.goto(path)
  await page.waitForSelector('body[data-ready]', { state: 'attached' })
  await page.evaluate(
    ({ name, manual, markup, code }) => {
      const library = (window as unknown as Record<string, StageLibrary>)[name]!
      if (manual) library.config({ clock: 'manual' })
      document.querySelector('#stage')!.innerHTML = markup
      new Function(code)()
      ;(window as unknown as { unbind: () => void }).unbind = library.bind()
    },
    { name: global, manual: manualClock, markup: html, code: setup },
  )
  await page.evaluate(([name, count]) => (window as unknown as Record<string, StageLibrary>)[name]!.frames(count), [global, frames] as const)
}

// An element's box on the page.
export async function box(page: Page, id: string) {
  return (await page.locator(`#${id}`).boundingBox())!
}
