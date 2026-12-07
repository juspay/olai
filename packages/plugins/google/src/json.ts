/**
 * THIS PACKAGE'S ONE TYPE GUARD for JSON that came from somewhere else:
 * Google's answers and the replies a story line reads back. It proves an
 * object and nothing about its fields; each reader checks the fields it uses.
 */

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)
