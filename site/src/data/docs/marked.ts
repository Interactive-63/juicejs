// Words of the docs as HTML. Code is written in backticks and a link as [words](address), where an address that starts
// with a hash is the id of something in the docs, on whichever page it is.
import { plain } from '../../docs/code'
import { filled } from './library'
import { placeOf } from './pages'

// Code with more letters than this may be broken over two lines. A name with fewer fits on any phone.
const LONGEST_NAME = 26
// One piece of code, marked when it is long.
const coded = (said: string) => `<code${said.replace(/&\w+;/g, '.').length > LONGEST_NAME ? ' class="long"' : ''}>${said}</code>`

const addressed = (to: string) => (to.startsWith('#') ? placeOf(to.slice(1)) : to)

/** Words with their code and their links marked up. */
export const marked = (words: string) =>
  plain(filled(words))
    .replace(/`([^`]+)`/g, (_, said) => coded(said))
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, said, to) => `<a class="link" href="${addressed(to)}">${said}</a>`)

/** The same words with nothing marked, for a title or a search. */
export const bare = (words: string) => filled(words).replaceAll('`', '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
