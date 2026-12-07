// A short tone written as a WAV file in memory, so the playground and the browser suite can play a sound file
// without one sitting in the repo.

const SAMPLE_RATE = 22050
const TONE_MS = 140
const TONE_HZ = 660
// The loudest sample, about half of 16-bit full scale.
const PEAK = 0x3fff
const HEADER_BYTES = 44

// The bytes of a mono 16-bit WAV holding a tone that fades out over its length.
export function toneBytes(ms = TONE_MS, hz = TONE_HZ): Uint8Array {
  const samples = Math.round((SAMPLE_RATE * ms) / 1000)
  const view = new DataView(new ArrayBuffer(HEADER_BYTES + samples * 2))
  // Writes four ASCII characters at a byte offset.
  const tag = (at: number, text: string) => [...text].forEach((char, i) => view.setUint8(at + i, char.charCodeAt(0)))
  tag(0, 'RIFF')
  view.setUint32(4, HEADER_BYTES - 8 + samples * 2, true)
  tag(8, 'WAVE')
  tag(12, 'fmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, 1, true)
  view.setUint32(24, SAMPLE_RATE, true)
  view.setUint32(28, SAMPLE_RATE * 2, true)
  view.setUint16(32, 2, true)
  view.setUint16(34, 16, true)
  tag(36, 'data')
  view.setUint32(40, samples * 2, true)
  for (let i = 0; i < samples; i++) {
    view.setInt16(HEADER_BYTES + i * 2, Math.sin((2 * Math.PI * hz * i) / SAMPLE_RATE) * (1 - i / samples) * PEAK, true)
  }
  return new Uint8Array(view.buffer)
}

// A blob URL serving the tone, for sounds().
export function toneUrl(): string {
  return URL.createObjectURL(new Blob([toneBytes() as BlobPart], { type: 'audio/wav' }))
}
