// Runs code that a reader can change, in a frame of its own that can reach nothing outside itself.
import type { Code } from '../play/run'
import { after, clamp } from './page'

// Never `allow-same-origin`. Without it the frame has no origin, so what is typed cannot read or change this page, its
// storage or its cookies. The policy in pages/play stops it loading or sending anything, and the one in layouts/DocsPage
// stops it leaving for another address.
const SANDBOX = 'allow-scripts allow-forms'
// The dev server only answers to the whole name. Where the site is hosted that one would be sent on to the short one.
const PLAY = import.meta.env.DEV ? '/play/index.html' : '/play/'
// How long a frame has to start before it is taken away, ms. Code that never ends is stopped by this.
const SLOWEST = 4000
// How tall a result may ask to be, px, and how much of what it says is shown, in letters.
export const SHORTEST = 200
const TALLEST = 900, MOST_SAID = 220
// All that Safari will say about a mistake in a frame that has no origin.
const HIDDEN = 'Script error.'

// What a frame says: how far along it is, how tall its result is, or what went wrong.
interface Said {
  kind: 'waiting' | 'ready' | 'tall' | 'warned' | 'wrong'
  words?: string
  px?: number
}
interface Made {
  frame: HTMLIFrameElement
  from: Window
}

/** What runs the code of one example. */
export interface Runner {
  run(code: Code): void
  stop(): void
  /** Whether a frame is there or on its way. */
  readonly live: boolean
}

// The window of every live frame, and who is listening to it.
const windows = new Map<MessageEventSource, (said: Said) => void>()

/** Hears what the frames say. Nothing else that is sent to this page is listened to. */
export function listenToFrames(): void {
  addEventListener('message', ({ source, data }) => {
    const said = data?.juiceDocs
    if (said && typeof said == 'object') windows.get(source!)?.(said)
  })
}

/** Runs code in a pane, and passes on what goes wrong. The old frame stays until the new one is ready, so nothing blinks. */
export function runner(pane: HTMLElement, say: (words: string) => void): Runner {
  let shown: Made | null = null, coming: Made | null = null, timer = 0
  const drop = (made: Made | null) => {
    if (!made) return
    windows.delete(made.from)
    made.frame.remove()
  }
  const stop = () => {
    clearTimeout(timer)
    drop(coming)
    drop(shown)
    shown = coming = null
  }
  function run(code: Code): void {
    clearTimeout(timer)
    drop(coming)
    const frame = document.createElement('iframe')
    frame.setAttribute('sandbox', SANDBOX)
    frame.title = 'What the code does'
    frame.src = PLAY
    pane.append(frame)
    const made: Made = (coming = { frame, from: frame.contentWindow! })
    let sent = false, loads = 0, tall = 0
    // A frame loads once. Loading again means the code sent it somewhere else.
    frame.addEventListener('load', () => {
      if (++loads < 2) return
      stop()
      say('The code tried to leave its window, so it was stopped.')
    })
    windows.set(made.from, ({ kind, words, px }) => {
      if (kind == 'waiting' && !sent) {
        sent = true
        made.from.postMessage({ juiceDocs: code }, '*')
      }
      if (kind == 'ready' && made == coming) {
        clearTimeout(timer)
        drop(shown)
        shown = made
        coming = null
        frame.className = 'on'
      }
      // It may grow while it runs and never shrinks, so opening a panel moves the page once
      if (kind == 'tall' && px! > tall && px! < Infinity) pane.style.setProperty('--tall', `${(tall = clamp(px!, SHORTEST, TALLEST))}px`)
      if (kind == 'warned') say(String(words).replace('[juicejs] ', '').slice(0, MOST_SAID))
      if (kind == 'wrong') say(words == HIDDEN ? 'That does not run. Look for a missing bracket or quote first.' : `That does not run: ${String(words).replace(/^(Uncaught )?(\w*Error: )?/, '').slice(0, MOST_SAID)}`)
    })
    timer = after(SLOWEST, () => {
      drop(made)
      coming = null
      say('That did not start within four seconds, so it was stopped.')
    })
  }
  return { run, stop, get live() { return !!(shown || coming) } }
}
