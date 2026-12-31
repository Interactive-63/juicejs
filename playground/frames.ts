// Waiting on animation frames, shared by the playground's fixtures and proofs.

// Lets the page draw `count` more frames, so work queued for them has run before the caller goes on.
export function frames(count = 2): Promise<void> {
  return new Promise((resolve) => {
    const tick = () => (count-- > 0 ? requestAnimationFrame(tick) : resolve())
    tick()
  })
}
