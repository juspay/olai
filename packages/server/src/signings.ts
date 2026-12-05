/**
 * WHICH PROVIDER OF THE SIGN-IN HEADERS IS STANDING, as a number a tab can
 * compare (juspay/olai#766).
 *
 * A socket is accepted with the trusted sign-in headers the standing provider
 * names (`./serve.ts`'s `upgradeHeaders`), so a socket accepted under one
 * provider — or under none — keeps that provider's headers for its life. A tab
 * must replace its connection when the provider changes, and only then: every
 * other plugin change keeps the socket it has. The roster's per-row mount
 * count cannot say this, because it counts SURFACE mounts and the row that
 * provides the headers has no surface of its own; so the serve counts the
 * provider itself.
 * `undefined` while nothing provides the headers. The count moves each time a
 * provider is seen that is not the last one seen, read whenever the roster is
 * published — which a plugin change always does once it has settled. A
 * provider replaced between two publishes is a different object, so it is
 * still a new number. The last provider is held only while it stands.
 */
export const countSignings = <P extends object>(current: () => P | undefined): (() => number | undefined) => {
  let standing: P | undefined
  let count = 0
  return () => {
    const now = current()
    if (now === undefined) {
      standing = undefined
      return undefined
    }
    if (now !== standing) {
      standing = now
      count += 1
    }
    return count
  }
}
