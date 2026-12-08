/**
 * The tokens a run is stamped with: its id and its write id. A UUID where the platform has one (the browser and Node
 * 24 both do), so a run written on one device never collides with one written on another.
 */
export const randomToken = (): string =>
  typeof globalThis.crypto?.randomUUID === "function"
    ? globalThis.crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
