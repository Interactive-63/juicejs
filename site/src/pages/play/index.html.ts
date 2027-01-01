// The page each example of the docs runs in. All of it is in the one file, so its own policy can keep it from loading or
// sending anything. It is only ever shown in a sandboxed frame: see docs/runner.ts for the outside of that.
import shrikhand from '@fontsource/shrikhand/files/shrikhand-latin-400-normal.woff2?inline'
import gabarito from '@fontsource-variable/gabarito/files/gabarito-latin-wght-normal.woff2?inline'
import type { APIRoute } from 'astro'
import script from 'virtual:juice/play'
import styles from '../../play/play.css?raw'

// Nothing in here may reach the network, and nothing but this page's own text may run or style it.
const SEALED = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; font-src data:; img-src data:; media-src data:; connect-src data:; form-action 'none'; base-uri 'none'"

// A page has to pass both policies. This one keeps out scripts the host adds to every page it sends, whose faults would
// read as the reader's own. It is no secret from the code that runs here: what that may do is up to the policy above.
const NONCE = 'juice'
const OURS = `script-src 'nonce-${NONCE}'; script-src-attr 'unsafe-inline'`

const FACES = `@font-face { font-family: Shrikhand; font-weight: 400; src: url(${shrikhand}) format('woff2'); }
@font-face { font-family: Gabarito; font-weight: 400 900; src: url(${gabarito}) format('woff2'); }`

/** The finished page. */
export const GET: APIRoute = () => {
  if (/<\/script/i.test(script)) throw new Error('The script would end its own tag early.')
  const page = `<!doctype html>
<html lang="en-AU">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${SEALED}">
<meta http-equiv="Content-Security-Policy" content="${OURS}">
<meta name="robots" content="noindex">
<title>What the code does</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
${FACES}
${styles}
</style>
</head>
<body>
<div id="result"></div>
<script nonce="${NONCE}">
${script}
</script>
</body>
</html>
`
  return new Response(page, { headers: { 'Content-Type': 'text/html; charset=utf-8' } })
}
