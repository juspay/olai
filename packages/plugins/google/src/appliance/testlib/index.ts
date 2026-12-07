/**
 * THE GOOGLE APPLIANCE, AS ONE DOOR — what a scenario hands a serve.
 *
 * `OLAI_GOOGLE_ENDPOINT` is `startFakeGoogle(name).origin`: one loopback origin
 * serving every Google address the plugin spends. The harness also takes the
 * row's variable names from here, to set them and to strip them from every
 * spawn, and the two credential values `@google-doors` puts in them. The plugin
 * never imports this door.
 */

export { startFakeGoogle } from "./fake-google.ts"
export type { FakeGoogle, FakeGoogleByName, FakeGoogleInput, GoogleRequest } from "./fake-google.ts"

export { DOOR, DOORS } from "../../doors.ts"
export { ADDRESS, DOOR_VALUES } from "./fixtures.ts"
