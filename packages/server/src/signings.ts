/**
 * HOW MANY TIMES THE SIGN-IN PROVIDER HAS BEEN OFFERED, as a number a tab can
 * compare (juspay/olai#766).
 *
 * A socket keeps what its upgrade resolved — the trusted sign-in headers the
 * provider named, and the person the provider made of them — for its life
 * (`./serve.ts`'s `upgradeHeaders`). The provider's own settings decide that
 * person too, without touching the header list, and an edit to them restarts
 * the row, which offers the service again. So a tab must replace its
 * connection when the providing row offers it again — switched on, or
 * restarted by a settings edit — or stops offering it, and only then: every
 * other plugin change keeps the socket it has.
 *
 * The number counts the provider's REGISTRATIONS, read whenever the roster is
 * published — which a plugin change always does once it has settled. What is
 * compared is the registration (`@olai/effect-cordis`'s `registrationOf`), not
 * the service, which a provision mints per call, and not the providing fiber,
 * which a settings edit restarts as the same object. `undefined` while nothing
 * provides it.
 */
export const countSignings = (registration: () => object | undefined): (() => number | undefined) => {
  let standing: object | undefined
  let count = 0
  return () => {
    const now = registration()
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
