// Development warnings. Each message is printed once; production builds strip the body and every guarded call.

let seen: Set<string> | undefined

// Prints a [juicejs] warning the first time a message is given, with any values that help find the cause.
export function warn(message: string, ...detail: unknown[]): void {
  if (process.env.NODE_ENV !== 'production') {
    seen ??= new Set()
    if (!seen.has(message)) {
      seen.add(message)
      console.warn(`[juicejs] ${message}`, ...detail)
    }
  }
}
