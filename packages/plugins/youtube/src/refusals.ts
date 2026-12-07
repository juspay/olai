/**
 * EVERY WAY A CALL CAN BE REFUSED, as the one whole sentence the caller reads.
 *
 * The sentences are this plugin's, so an agent reads the same words whatever
 * yt-dlp's wording was this release; only the last arm, a failure nothing here
 * recognises, carries the downloader's own last line.
 *
 * yt-dlp appends advice to sign in to every YouTube reason that mentions a
 * sign-in (`_youtube_login_hint` in its `extractor/youtube/_base.py`: "Use
 * --cookies-from-browser or --cookies for the authentication"). That advice
 * must never reach an agent, so every failure that carries it, or names
 * something only a signed-in viewer may watch, gets {@link SIGN_IN} instead.
 */

import { Data } from "effect"

export class YoutubeRefusal extends Data.TaggedError("YoutubeRefusal")<{ readonly reason: string }> {}

export const NOT_YOUTUBE =
  "That is not a YouTube video link: give a link on youtube.com or youtu.be (http or https), or an 11-character video id."

export const NO_DOWNLOADER =
  "olai has no YouTube downloader configured: OLAI_YT_DLP is empty, so this serve cannot read videos."

export const NOT_ABSOLUTE =
  "OLAI_YT_DLP does not name an absolute path, so this serve has no YouTube downloader it can start."

export const NOT_EXECUTABLE =
  "The YouTube downloader that OLAI_YT_DLP names could not be started: it is missing or not executable."

export const NOT_FOUND = "That video does not exist, or YouTube has removed it."

export const SIGN_IN =
  "Only a viewer signed in to YouTube may watch this video (it is private, members-only or age-restricted); olai reads YouTube anonymously and will not read it."

export const BOT_WALL =
  "YouTube asked for proof that this is not a bot and refused to answer; olai never signs in to YouTube for this, so the video cannot be read from this machine for now."

export const RATE_LIMITED = "YouTube is rate-limiting this machine; try again later."

/** How long one downloader child may run before it is stopped. */
export const TIMEOUT_SECONDS = 60

export const TIMED_OUT = `YouTube did not answer within ${TIMEOUT_SECONDS} seconds, so the read was stopped.`

export const NO_METADATA = "The YouTube downloader answered with something that is not a video's details."

/** The sentence for a child that exited non-zero, read off its stderr. */
export const refusalOf = (stderr: string, code: number | null): string => {
  if (/not a bot/i.test(stderr)) return BOT_WALL
  if (/HTTP Error 429|Too Many Requests|rate[- ]?limit|try again later/i.test(stderr)) return RATE_LIMITED
  if (/sign in|--cookies|members-only|Join this channel|Private video|age-restricted|registered users|Login details are needed/i.test(stderr)) return SIGN_IN
  if (/Video unavailable|does not exist|has been removed|has been terminated/i.test(stderr)) return NOT_FOUND
  const lines = stderr.split("\n").map((line) => line.trim()).filter((line) => line !== "")
  const last = lines.findLast((line) => line.startsWith("ERROR:")) ?? lines.at(-1)
  return last === undefined
    ? `The YouTube downloader stopped with exit status ${code ?? "none"} and said nothing.`
    : `The YouTube downloader failed: ${last}`
}
