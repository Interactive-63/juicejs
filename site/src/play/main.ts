// The script of the page each example runs in: the library as its development script has it, then the runner.
import { inspect } from '../../../src/dev/inspect.js'
import { tune } from '../../../src/dev/tune.js'
import { load } from '../../../src/entries/load.js'
import { listen } from './run'

// Loads the library and gives back its start. It reads a page once the page is ready, which here is when the code has
// arrived, so what it would do then is kept.
function loadUnstarted(): () => void {
  let start = () => {}
  document.addEventListener = (_: string, begin: any) => (start = begin)
  load(inspect)
  delete document.addEventListener
  return start
}

const start = loadUnstarted()
Object.assign((window as any).juice, { tune })
listen(start)
