// Blip: a short synthesised tone with no file to load, rising or falling when asked.
import { feel } from '../../../core/feel.js'
import type { FiredDef } from '../../../core/registry.js'
import { ready } from '../../audio.js'

interface BlipParams {
  note: 'low' | 'mid' | 'high'
  /** Hz; given, it replaces the note's. */
  freq?: number
  /** The end frequency over the start: 1.5 rises, 0.6 falls. */
  slide: number
  wave: OscillatorType
  volume: number
}

// Each note's frequency in Hz.
const NOTES: Record<string, number> = { low: 220, mid: 440, high: 880 }
// How long the tone takes to reach its volume, so it starts without a click.
const BLIP_ATTACK_MS = 2
// The level an exponential fade ends on, since it cannot reach zero.
const SILENCE = 0.0001

export const blip: FiredDef<BlipParams> = {
  name: 'blip',
  kind: 'fired',
  defaults: { note: 'mid', slide: 1, wave: 'triangle', duration: 80, volume: 0.2 },
  args: ['note', 'duration'],
  scales: ['volume'],
  reduced: 'safe',
  // An oscillator sliding exponentially from its frequency to `slide` times it over the duration, through a
  // gain that rises to `volume` in a moment and fades exponentially to silence by the end.
  play(ctx, p) {
    // Starts the tone, now or once it may.
    const start = () =>
      ready((ac, out) => {
        const t = ac.currentTime
        const end = t + (p.duration as number) / 1000
        const freq = (p.freq || NOTES[p.note] || NOTES.mid!) * feel().pitch
        const oscillator = ac.createOscillator()
        const gain = ac.createGain()
        oscillator.type = p.wave
        oscillator.frequency.setValueAtTime(freq, t)
        oscillator.frequency.exponentialRampToValueAtTime(freq * p.slide, end)
        gain.gain.setValueAtTime(0, t)
        gain.gain.linearRampToValueAtTime(p.volume, t + BLIP_ATTACK_MS / 1000)
        gain.gain.exponentialRampToValueAtTime(SILENCE, end)
        oscillator.connect(gain).connect(out)
        oscillator.start(t)
        oscillator.stop(end)
        return oscillator
      })
    return ctx.delay ? ctx.after(start) : start()
  },
}
