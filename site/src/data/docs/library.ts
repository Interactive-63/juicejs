// The library's own figures, which some sentences quote: its version, and its size as one script.
import SIZE from 'virtual:juice/size'
import { version } from '../../../../package.json'

export { SIZE }

const FIGURES: Record<string, string> = { size: String(SIZE), version, minor: version.split('.').slice(0, 2).join('.') }

/** Words with the figures they ask for: `{size}` in KB, `{version}`, and `{minor}` for its first two numbers. */
export const filled = (words: string) => words.replace(/\{(size|version|minor)\}/g, (_, name) => FIGURES[name]!)
