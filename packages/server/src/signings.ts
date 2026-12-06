/**
 * WHICH MOUNT OF THE SIGN-IN PROVIDER IS STANDING, as a number a tab can
 * compare (juspay/olai#766).
 *
 * A socket keeps what its upgrade resolved — the trusted sign-in headers the
 * provider named, and the person the provider made of them — for its life
 * (`./serve.ts`'s `upgradeHeaders`). The provider's own settings decide that
 * person too, without touching the header list, and a change to them remounts
 * the row. So a tab must replace its connection when the providing row is
 * mounted again, switched on or switched off — and only then: every other
 * plugin change keeps the socket it has.
 *
 * The number counts the provider's MOUNTS, read whenever the roster is
 * published — which a plugin change always does once it has settled. What is
 * compared is the mount (`@olai/effect-cordis`'s `providerOf`), not the
 * service: a provision mints its value per call, so two reads of one mount are
 * two objects. `undefined` while nothing provides it.
 */
export const countSignings = (provider: () => object | undefined): (() => number | undefined) => {
  let standing: object | undefined
  let count = 0
  return () => {
    const now = provider()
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
