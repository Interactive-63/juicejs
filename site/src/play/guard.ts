// Stops a loop that never ends. Code here runs as it is typed, so a `while` is often read before the line that ends it
// is written, and in some browsers this frame shares a thread with the page around it: one endless loop would hang both.

/** How long one loop, or several in a row, may hold the page, ms. */
const LONGEST = 800
/** What each loop asks before it goes round again. run.ts puts `going` there. */
const ASKS = 'RUNNING.going()'
// What comes before a slash that opens a pattern and is not a division.
const BEFORE_REGEX = /(^|[=(,:[!&|?{};\n]|\breturn)\s*$/

// Where whatever starts at a place ends, if it is text that only looks like code: a string, a remark or a pattern. One
// template inside another is not followed, which at worst puts the check into words.
function past(code: string, at: number): number {
  const c = code[at]!, two = code.slice(at, at + 2)
  const to = (end: string) => {
    const from = code.indexOf(end, at + 2)
    return from < 0 ? code.length : from + end.length
  }
  if (two == '//') return to('\n')
  if (two == '/*') return to('*/')
  if (!`'"\``.includes(c) && !(c == '/' && BEFORE_REGEX.test(code.slice(0, at)))) return at
  for (let i = at + 1; i < code.length; i++) {
    if (code[i] == '\\') i++
    else if (code[i] == c) return i + 1
  }
  return code.length
}

/** Puts the check in the condition of every `while`, `do` and counting `for`. What is in a loop is left as it was. */
export function guard(code: string): string {
  let out = ''
  for (let i = 0; i < code.length; ) {
    const next = past(code, i), loop = next == i && !/[\w$.]/.test(code[i - 1] ?? '') && /^(while|for)\s*\(/.exec(code.slice(i))
    if (!loop) {
      out += code.slice(i, Math.max(next, i + 1))
      i = Math.max(next, i + 1)
      continue
    }
    // The brackets after it, and the places inside them that a `for` is divided at
    const open = i + loop[0].length, divides: number[] = []
    let end = open, depth = 1
    while (end < code.length && depth) {
      const skip = past(code, end)
      if (skip > end) {
        end = skip
        continue
      }
      if ('([{'.includes(code[end]!)) depth++
      if (')]}'.includes(code[end]!)) depth--
      if (code[end] == ';' && depth == 1) divides.push(end)
      end++
    }
    const inside = (from: number, to: number) => guard(code.slice(from, to))
    out += loop[0]
    if (loop[1] == 'while') out += `${ASKS} && (${inside(open, end - 1)}))`
    else if (divides.length == 2) out += `${inside(open, divides[0]!)}; ${ASKS} && (${inside(divides[0]! + 1, divides[1]!).trim() || true}); ${inside(divides[1]! + 1, end)}`
    else out += inside(open, end)
    i = end
  }
  return out
}

let began = 0
/** Asked by every loop each time round. It starts counting afresh once the page has had a turn of its own. */
export function going(): true {
  if (!began) {
    began = performance.now()
    setTimeout(() => (began = 0))
  }
  if (performance.now() - began > LONGEST) throw new Error('A loop here never ends, so it was stopped.')
  return true
}
