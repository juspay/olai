/**
 * WHETHER THE SIGN-IN HEADERS HAVE CHANGED, as a number a tab can compare
 * (juspay/olai#766).
 *
 * A socket is accepted with the trusted sign-in headers named at that moment
 * (`./serve.ts`'s `upgradeHeaders`), and keeps them for its life. So a tab
 * must replace its connection when that list changes — the row that names
 * them switched on, off, or remounted naming others — and only then: every
 * other plugin change keeps the socket it has.
 *
 * The number is how many times the list has changed since the serve started,
 * read whenever the roster is published — which a plugin change always does
 * once it has settled. The LIST is compared, not the provider: the service a
 * row offers is minted per call, so its identity says nothing, and a provider
 * remounted naming the same headers leaves every socket as good as it was.
 * `0` until the first change, which the roster leaves out.
 */
export const countSignings = (current: () => ReadonlyArray<string>): (() => number) => {
  let standing: ReadonlyArray<string> | undefined
  let count = 0
  return () => {
    const now = current()
    if (standing !== undefined && !sameHeaders(standing, now)) count += 1
    standing = [...now]
    return count
  }
}

const sameHeaders = (a: ReadonlyArray<string>, b: ReadonlyArray<string>): boolean =>
  a.length === b.length && a.every((one, at) => one === b[at])
