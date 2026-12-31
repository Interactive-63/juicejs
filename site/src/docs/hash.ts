// The part of an address after its `#`, read as the id it names.

/** The id a hash names: decoded, or as it is written when it cannot be. */
export function idOf(hash: string): string {
  const written = hash.slice(1)
  try {
    return decodeURIComponent(written)
  } catch {
    return written
  }
}
