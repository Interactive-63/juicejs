// Turns a juice's demonstration into what an example can show.
import type { Shown } from './changes'
import type { Sample } from './examples'

const PARTS = ['html', 'css', 'js'] as const

/** Each way of changing a juice, as the whole code with that line in it. */
export const optionsOf = ({ lines, quiet: _, ...base }: Shown): Sample[] =>
  Object.entries(lines).map(([name, change]) => {
    const { line = '', ...parts } = typeof change == 'string' ? { line: change } : change
    const all: Sample = { ...base, ...parts, name }
    for (const part of PARTS) if (all[part]) all[part] = all[part].replaceAll('@@', line)
    return all
  })
