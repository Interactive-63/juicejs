// The lists in the docs that can be played: the named blends, and a lane for each spring.
import { move, play } from '../crate/juice'
import { $, $$, after } from './page'

// How long a blend that never ends goes on for when nobody stops it, and how long one that sent its button away waits
// before it comes back, ms.
const LONGEST = 5000, AWAY = 420

// Plays a blend on its own button. One that goes on until it is stopped is stopped by a second press, or in time.
function startBlends(): void {
  const going = new Map<HTMLElement, ReturnType<typeof play>>()
  for (const button of $$('[data-blend]')) {
    button.addEventListener('click', () => {
      const { blend, endless } = button.dataset
      if (going.has(button)) {
        going.get(button)!.stop()
        going.delete(button)
        return
      }
      const run = play(blend!, button)
      if (endless != null) {
        going.set(button, run)
        after(LONGEST, () => {
          if (going.get(button) != run) return
          run.stop()
          going.delete(button)
        })
      }
      if (blend == 'dismiss') run.finished.then(() => after(AWAY, () => {
        run.stop()
        play('pop(mode:from)', button)
      }))
    })
  }
}

// A drop crosses each lane on the spring the lane is named for.
function startLanes(): void {
  for (const lane of $$('.lane')) {
    const drop = $('.drop', lane), mover = move(drop, lane.dataset.role)
    let there = false
    lane.addEventListener('click', () => {
      there = !there
      mover.to({ x: there ? drop.parentElement!.clientWidth - drop.offsetWidth : 0 })
    })
  }
}

/** Makes whichever of the lists the page has work. */
export function startLists(): void {
  startBlends()
  startLanes()
}
