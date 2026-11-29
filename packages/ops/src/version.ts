/**
 * A DOCUMENT'S VERSION — sixteen hex digits of the SHA-256 of its text, as
 * UTF-8.
 *
 * What `markdown_read` answers, what every document write answers for the text
 * it left, and what a document write takes as its condition instead of the
 * whole previous text (`@olai/format`'s `WriteDocumentRequest`). A CONTENT
 * hash, not the store's revision: the revision starts again in every process
 * and moves on every write anywhere in the directory, so it can neither name a
 * document nor survive a restart, where the same text answers the same version
 * everywhere and always. Sixteen digits is the trade every content-addressed
 * name in this tree makes.
 *
 * Here rather than on the floor because `@olai/format` runs in a browser and
 * this needs `node:crypto`; nothing a browser bundles reaches this package.
 */
import { createHash } from "node:crypto"

export const documentVersion = (text: string): string =>
  createHash("sha256").update(text, "utf8").digest("hex").slice(0, 16)
