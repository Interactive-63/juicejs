// Which way script is written on these pages: with the script tag or with npm. The choice is kept for the next visit. The
// page's root carries it, so code that is sent both ways only has the other one hidden by the styles.
import { forTag, type Way } from './code'
import { choose } from './controls'
import { $$, root } from './page'

// The layout reads the same name before anything is drawn.
const KEPT = 'juice-way'
const followers = new Set<() => void>()

const way = (): Way => (root.dataset.way == 'npm' ? 'npm' : 'tag')

/** Script the way it is being shown. */
export const written = (code: string) => (way() == 'npm' ? code : forTag(code))

/** Has the pickers inside an element show the way that is chosen. */
export function markWay(within: ParentNode): void {
  for (const button of $$('button[data-way]', within)) choose(button, button.dataset.way == way())
}

/** Calls something whenever the way is changed, until the page is left. */
export function onWay(fn: () => void, { signal }: { signal: AbortSignal }): void {
  followers.add(fn)
  signal.addEventListener('abort', () => followers.delete(fn))
}

/** Listens to every picker there is or will be. */
export function listenToWay(): void {
  document.addEventListener('picked', ({ target }) => {
    const { way: to } = (target as HTMLElement).dataset
    if (!to) return
    root.dataset.way = to
    try {
      localStorage.setItem(KEPT, to)
    } catch {}
    markWay(document)
    for (const follow of followers) follow()
  })
}
