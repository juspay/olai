/**
 * TWO SPELLINGS OF ONE TOOL NAME, and the pair is exact.
 *
 * An MCP tool of olai's is named with underscores (`markdown_read`), and one
 * agent on the other side of a wire joins server and tool with that same
 * character (`mcp_<server>_<tool>`). A name that may hold `_` in either half
 * therefore cannot say where the server ends. {@link jointless} is the second
 * spelling: every `_x` becomes `X`, so a tool name holds no underscore and
 * `mcp_<server>_<tool>` has exactly one `_` after `mcp_`.
 *
 * PURE, STATIC, AND A CONTRACT RATHER THAN A LIVE VALUE: nothing here reads a
 * vault, a plugin or a process, so a plugin and the server may import the same
 * two functions (`website/docs/architecture/cordis.md`, "Importing a module is
 * not depending on a plugin").
 */

/** The names {@link jointless} has a spelling for: lower-case letters, digits
 *  and hyphens, with each underscore followed by one lower-case letter. */
const SPELT = /^(?:[a-z0-9-]|_[a-z])+$/

/** The names {@link jointed} has a spelling for. */
const JOINED = /^[A-Za-z0-9-]+$/

/**
 * `markdown_read` → `markdownRead`, `vault-plugins_guide` →
 * `vault-pluginsGuide`. `null` for a name with no such spelling — an upper-case
 * letter, `a_3`, `a__b`, a leading or trailing `_`, or nothing at all.
 *
 * The result holds no `_`: every one in the input was followed by a lower-case
 * letter and became an upper-case one.
 */
export const jointless = (name: string): string | null =>
  SPELT.test(name) ? name.replace(/_([a-z])/g, (_, letter: string) => letter.toUpperCase()) : null

/**
 * The exact inverse of {@link jointless} on its range: `markdownRead` →
 * `markdown_read`. `null` for a name holding anything but letters, digits and
 * hyphens.
 */
export const jointed = (spelt: string): string | null =>
  JOINED.test(spelt) ? spelt.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`) : null
