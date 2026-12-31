// Starts Get started, the docs and Juice UI: each part in the order they need each other.
import { bind } from '../crate/juice'
import { listenToControls } from './controls'
import { listenToShow } from './labels'
import { startLogo } from './logo'
import { root } from './page'
import { listenToFrames } from './runner'
import { listenToSlash } from './search'
import { listenToLinks, startHere } from './turning'
import { listenToWay } from './way'

listenToControls()
listenToWay()
listenToFrames()
listenToSlash()
listenToShow()
listenToLinks()
startLogo()
startHere()
bind()
root.classList.remove('still')
