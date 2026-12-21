/** The devices are owned once per alerts activation. Gates live here so every
 * trigger obeys the same switches; withdrawal clears the icon before release. */
import { createEffect, onCleanup } from "solid-js"
import type { Channel, Notice } from "./contract.ts"

type Choices = Pick<Channel, "alertsOn" | "alertSoundOn">
type Devices = Pick<Channel, "notify" | "chime" | "wear">

/** The two switches as their entries stand right now (`Preference.stored`):
 *  plain reads, for the verbs that run outside any tracking scope. */
export type Stored = { readonly alertsOn: () => boolean; readonly alertSoundOn: () => boolean }

/**
 * Called inside the provider's root; injected devices let the gate be tested
 * without a desktop. Nothing is queued for a later gesture or preference.
 *
 * THE GATES READ THE PREFERENCES AS THEY STAND, not the switches. A device
 * verb is called from wherever the thing it announces happened — a chat's
 * effect callback, a reminder's circuit — where a signal read is a read
 * nothing tracks. A preference already answers with its entry as it stands
 * (`stored`), with no signal in the way and no copy of one to fall a flush
 * behind, so that is what the verbs ask. The one reactive use of the switches
 * is the effect below: turning Alerts off takes the badge down.
 */
export const gateDevices = (
  choices: Choices,
  stored: Stored,
  devices: Devices & { readonly clearIcon: () => void },
): Devices => {
  let active = true
  createEffect(
    () => choices.alertsOn(),
    (on) => {
      if (!on) devices.wear(0)
    },
  )
  // THE APP ICON ONLY, on the way out. The tab's mark is this activation's own
  // state: its one reader is withdrawn first and takes the tab's mark down
  // itself, so writing it here would be a teardown writing a signal, which an
  // `onCleanup` never does (kolu#2489). `../badge.ts`'s `clearIcon` writes none.
  onCleanup(() => { active = false; devices.clearIcon() })
  return {
    notify: async (notice: Notice) => { if (active && stored.alertsOn()) await devices.notify(notice) },
    chime: () => { if (active && stored.alertsOn() && stored.alertSoundOn()) devices.chime() },
    wear: count => { if (active) devices.wear(stored.alertsOn() ? count : 0) },
  }
}
