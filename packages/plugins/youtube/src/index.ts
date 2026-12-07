/**
 * THE YOUTUBE PLUGIN — an agent reads a YouTube video as text.
 *
 * Two tools on olai's own tool list, `youtube_read` and `youtube_captions`,
 * answered by the pinned yt-dlp this plugin's `../default.nix` bakes as the
 * `OLAI_YT_DLP` knob. Anonymous: no sign-in, no cookie, no key. Nothing is
 * drawn in the browser.
 */

export { name } from "./wire.ts"
