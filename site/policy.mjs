// An Astro integration that gives every built page a policy of its own: only this site's script files, the inline
// scripts the page was built with and the visitor count may run. Whatever else finds its way into a page stays as text. Astro's own version
// covers styles too, which would refuse the inline ones these pages are drawn with.
import { createHash } from 'node:crypto'
import { readFile, readdir, writeFile } from 'node:fs/promises'
import { join, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

// What the policy goes after: the page's character set, which comes before anything that could run.
const CHARSET = /<meta charset="utf-8"\s*\/?>/
const SCRIPT = /<script\b([^>]*)>([\s\S]*?)<\/script>/g
// Cloudflare's Web Analytics, which the host adds to each page it sends. It sets no cookies.
const ANALYTICS = 'https://static.cloudflareinsights.com'
// The examples' page has a stricter policy of its own, and runs what a reader types.
const PLAY = `play${sep}`

// Whether a script tag holds code to run, and not data or the address of a file.
const runs = (attributes) => !/\ssrc=/.test(attributes) && !/\stype="(?!module"|text\/javascript")/.test(attributes)

/** The policy for a page's HTML. */
export function policyOf(html) {
  // A browser reads every line end as a line feed before it takes the hash.
  const hashes = [...html.matchAll(SCRIPT)]
    .filter(([, attributes]) => runs(attributes))
    .map(([, , code]) => `'sha256-${createHash('sha256').update(code.replace(/\r\n?/g, '\n')).digest('base64')}'`)
  return ["script-src 'self'", ANALYTICS, ...new Set(hashes)].join(' ') + "; object-src 'none'; base-uri 'none'"
}

/** A page's HTML with its policy in it. */
export function withPolicy(html) {
  if (html.match(new RegExp(CHARSET, 'g'))?.length != 1) throw new Error('A page needs one <meta charset="utf-8"> for its policy to follow.')
  return html.replace(CHARSET, (charset) => `${charset}<meta http-equiv="Content-Security-Policy" content="${policyOf(html)}">`)
}

/** The integration, for Astro's list of them. */
export const policy = () => ({
  name: 'juice-policy',
  hooks: {
    'astro:build:done': async ({ dir }) => {
      const root = fileURLToPath(dir)
      const pages = (await readdir(root, { recursive: true })).filter((path) => path.endsWith('.html') && !path.startsWith(PLAY))
      await Promise.all(pages.map(async (path) => writeFile(join(root, path), withPolicy(await readFile(join(root, path), 'utf8')))))
    },
  },
})
