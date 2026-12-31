// The search itself: what matches some words, and in what order.

/** Something the search can find, and where it is. */
export interface Thing {
  name: string
  /** What sort of thing it is, shown beside its name. */
  kind: string
  /** What is said about it, which is looked through as well. */
  words: string
  to: string
}

// The most it shows.
const MOST = 8

/** What matches, best first: a name that starts with the words, then one that holds them, then a sentence that does. */
export function matches(things: Thing[], asked: string): Thing[] {
  const wanted = asked.trim().toLowerCase()
  if (!wanted) return []
  const rank = ({ name, words }: Thing) => {
    const at = name.toLowerCase().indexOf(wanted)
    return at == 0 ? 0 : at > 0 ? 1 : words.toLowerCase().includes(wanted) ? 2 : -1
  }
  return things
    .map((thing) => ({ thing, score: rank(thing) }))
    .filter(({ score }) => score >= 0)
    .sort((a, b) => a.score - b.score)
    .slice(0, MOST)
    .map(({ thing }) => thing)
}
