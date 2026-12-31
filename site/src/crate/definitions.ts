// Every juice as the page was sent with it, so the scripts carry no second copy of the words.
import type { Juice, Row } from '../data/juices'

const sent: { juices: Juice[]; shared: Row[] } = JSON.parse(document.getElementById('juices')!.textContent!)

/** The 55 juices, in the order their pieces are in. */
export const PIECES = sent.juices
/** The settings every fired juice takes. */
export const SHARED = sent.shared
