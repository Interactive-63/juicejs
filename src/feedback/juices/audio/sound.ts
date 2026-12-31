// Sound: plays a sound file, named through sounds() or given by URL, a little higher or lower each time.
import { feel } from '../../../core/feel.js'
import type { FiredDef, Num } from '../../../core/registry.js'
import { warn } from '../../../core/warn.js'
import { ready } from '../../audio.js'

interface SoundParams {
  /** A name given to sounds(), or a URL. */
  src: string
  volume: number
  /** The playback rate: 1 is as recorded. */
  pitch: Num
  /** -1 is hard left, 1 hard right. */
  pan: number
}

export const sound: FiredDef<SoundParams> = {
  name: 'sound',
  kind: 'fired',
  defaults: { src: '', volume: 0.8, pitch: [0.96, 1.04], pan: 0 },
  args: ['src', 'volume'],
  scales: ['volume'],
  reduced: 'safe',
  // Plays the file through a gain of `volume`, panned only when asked, at its pitch times the feel set's.
  // Without a src there is nothing to play.
  play(ctx, p) {
    if (!p.src) {
      if (process.env.NODE_ENV !== 'production') warn('sound needs a src: a name given to sounds(), or a URL.')
      return
    }
    // Starts the sound, now or once it may.
    const start = () =>
      ready((ac, out, buffer) => {
        const source = ac.createBufferSource()
        const gain = ac.createGain()
        source.buffer = buffer!
        source.playbackRate.value = (p.pitch as number) * feel().pitch
        gain.gain.value = p.volume
        let last: AudioNode = source.connect(gain)
        if (p.pan) {
          const panner = ac.createStereoPanner()
          panner.pan.value = p.pan
          last = last.connect(panner)
        }
        last.connect(out)
        source.start()
        return source
      }, p.src)
    return ctx.delay ? ctx.after(start) : start()
  },
}
