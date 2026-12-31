// The address and the title of each page, and which juice an address names.

/** What the home page goes by where a juice's name would be. */
export const HOME = 'home'

/** Where a juice's page is, or the home page. */
export const addressOf = (name: string) => (name == HOME ? '/' : `/${name}/`)

/** What the browser's tab says on that page. */
export const titleOf = (name: string) => (name == HOME ? 'Juice JS' : `${name} | Juice JS`)

/** Whether a press on a link asks for another tab or window, which is left to the browser. */
export const elsewhere = (e: MouseEvent) => e.ctrlKey || e.metaKey || e.shiftKey || e.altKey

/** Whether a path is one of the pages that share the docs' header, which turn without loading whole. Home is not. */
export const turns = (path: string) => /^\/(get-started|docs)\/([\w-]+\/)?$/.test(path)

/** Which of these juices an address names, or the home page. One written as `/#pop` counts as `/pop/`. */
export function namedIn(path: string, hash: string, names: string[]): string {
  const asked = hash.slice(1), page = path.split('/').find(Boolean) ?? ''
  if (asked == HOME || names.includes(asked)) return asked
  return names.includes(page) ? page : HOME
}
