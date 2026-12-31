// How a setting's value is written: numbers, their units and colours by name.

// A value as it is written, with no more than two decimals.
export const show = (value: number | string) => (typeof value == 'number' ? String(+value.toFixed(2)) : String(value))
// Colours by name, and the dark ones, which need pale words on them.
export const NAMES: Record<string, string> = { '#fff': 'white', '#C9D96B': 'green', '#C93A14': 'red', '#FF9E2C': 'orange', '#2B0F2A': 'plum', currentColor: 'its own', '#000': 'black' }
export const DARK = ['#C93A14', '#2B0F2A', '#000']
// How a label puts the longer units.
export const SHORT_UNITS: Record<string, string> = { degrees: '\u00b0', 'px a second': 'px/s' }
// What a setting's number counts, as its words in the reference say.
export const unitOf = ({ words }: { words: string }) => (/^ms\b/.test(words) ? 'ms' : /^px a second/.test(words) ? 'px a second' : /^px\b/.test(words) ? 'px' : /^degrees/.test(words) ? 'degrees' : '')
