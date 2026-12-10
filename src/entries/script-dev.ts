// The one-script build for a page still being made: development warnings kept, and the page's juices checked once it
// is bound. Never for visitors.
import { inspect } from '../dev/inspect.js'
import { load } from './load.js'

load(inspect)
