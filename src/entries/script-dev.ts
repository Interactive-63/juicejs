// The one-script build for a page still being made: development warnings kept, the page's juices checked once it
// is bound, and juice.tune() to open the tuning panel. Never for visitors.
import { inspect } from '../dev/inspect.js'
import { tune } from '../dev/tune.js'
import { load } from './load.js'

load(inspect)
Object.assign((window as unknown as { juice: object }).juice, { tune })
