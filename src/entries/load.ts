// What the one-script builds do when they run: register every juice, define the named blends, bind the page's
// attributes and put every function on window.juice. Juice Box stays off until juice.box() is called.
import { box } from '../box/index.js'
import type { JuiceDef } from '../core/registry.js'
import * as dom from '../dom/index.js'
import * as feedback from '../feedback/index.js'
import * as core from '../index.js'
import * as intent from '../intent/index.js'
import * as motion from '../motion/index.js'

// What an entry exports that can be called, by name: its functions, without its juices.
const functions = (entry: object) => Object.fromEntries(Object.entries(entry).filter(([, value]) => typeof value == 'function'))

// Sets Juice JS going on the page. The script may run before the page has been read, or after. `then` runs once
// the page is bound.
export function load(then?: () => void): void {
  const juices = [motion, intent, feedback].flatMap((entry) => Object.values<unknown>(entry)).filter((value) => (value as JuiceDef).kind)
  core.use(...(juices as JuiceDef[]))
  core.define(feedback.blends)
  Object.assign(window, { juice: { ...core, ...dom, ...functions(motion), ...functions(intent), box } })

  const start = () => {
    dom.bind()
    then?.()
  }
  if (document.readyState == 'loading') document.addEventListener('DOMContentLoaded', start)
  else start()
}
