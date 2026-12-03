/** The devices are owned once per alerts activation. Gates live here so every
 * trigger obeys the same switches; withdrawal clears the icon before release. */
import { createEffect, onCleanup } from "solid-js"
import type { Channel, Notice } from "./contract.ts"

type Choices = Pick<Channel, "alertsOn" | "alertSoundOn">
type Devices = Pick<Channel, "notify" | "chime" | "wear">

/**
 * Called inside the provider's root; injected devices let the gate be tested
 * without a desktop. Nothing is queued for a later gesture or preference.
 *
 * THE GATES READ PLAIN VALUES, not the switches. A device verb is called from
 * wherever the thing it announces happened — a chat's effect callback, a
 * reminder's circuit — and a reactive read made there is a read nothing
 * tracks: it answers once and never follows, which is what Solid says about
 * it. So the two switches are read in ONE tracking scope, the effect below,
 * and the verbs are ordinary imperative guards over what that effect last
 * saw. The two plain values are seeded here rather than waiting for the first
 * flush, because a gate that is shut for the instant between this call and
 * that flush is a dropped alert, and this call sits in the provider's own
 * activation, where nothing is tracking anyway. The effect is what keeps them
 * true afterwards, so the dependency is declared and not hidden.
 */
export const gateDevices = (choices: Choices, devices: Devices): Devices => {
  let active = true
  let alertsOn = choices.alertsOn()
  let soundOn = choices.alertSoundOn()
  createEffect(
    () => ({ on: choices.alertsOn(), sound: choices.alertSoundOn() }),
    (switches) => {
      alertsOn = switches.on
      soundOn = switches.sound
      if (!switches.on) devices.wear(0)
    },
  )
  onCleanup(() => { active = false; devices.wear(0) })
  return {
    notify: async (notice: Notice) => { if (active && alertsOn) await devices.notify(notice) },
    chime: () => { if (active && alertsOn && soundOn) devices.chime() },
    wear: count => { if (active) devices.wear(alertsOn ? count : 0) },
  }
}
