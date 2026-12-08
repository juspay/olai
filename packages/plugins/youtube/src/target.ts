/**
 * WHICH VIDEO A CALLER MEANT, or a refusal — before any process starts.
 *
 * yt-dlp reads thousands of sites and, handed any URL, fetches it, loopback
 * included. So the caller's string never reaches it. A target is a YouTube
 * link (`youtube.com`, `youtu.be` or a subdomain of either, over http or
 * https) or a bare 11-character video id; the id is all that is kept, and
 * {@link canonical} rebuilds the one URL the downloader is given from it.
 *
 * A link with a user name or password in it is refused whole: it is how a
 * look-alike (`https://youtube.com@evil.example/`) puts a trusted name in front
 * of another host, and no YouTube link carries one.
 */

/** YouTube's video ids: eleven characters of URL-safe base64. */
const ID = /^[A-Za-z0-9_-]{11}$/

/** The paths under `youtube.com` whose next segment is the id. */
const ID_PATHS: Readonly<Record<string, true>> = { shorts: true, embed: true, live: true, v: true }

export interface Video {
  readonly id: string
  readonly url: string
}

/** The watch URL for an id, which is the only URL the downloader ever sees. */
export const canonical = (id: string): string => `https://www.youtube.com/watch?v=${id}`

const under = (host: string, domain: string): boolean => host === domain || host.endsWith(`.${domain}`)

const idOf = (link: URL): string | undefined => {
  const host = link.hostname.toLowerCase()
  const segments = link.pathname.split("/").filter((segment) => segment !== "")
  if (under(host, "youtu.be")) return segments.length === 1 ? segments[0] : undefined
  if (!under(host, "youtube.com")) return undefined
  if (segments.length === 1 && segments[0] === "watch") return link.searchParams.get("v") ?? undefined
  if (segments.length === 2 && Object.hasOwn(ID_PATHS, segments[0]!)) return segments[1]
  return undefined
}

/** The video a target names, or `undefined` when it names none this plugin
 *  will read. */
export const videoOf = (target: string): Video | undefined => {
  const text = target.trim()
  if (ID.test(text)) return { id: text, url: canonical(text) }
  let link: URL
  try {
    link = new URL(text)
  } catch {
    return undefined
  }
  if (link.protocol !== "https:" && link.protocol !== "http:") return undefined
  if (link.username !== "" || link.password !== "") return undefined
  const id = idOf(link)
  return id !== undefined && ID.test(id) ? { id, url: canonical(id) } : undefined
}
