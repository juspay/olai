/** An enabled entry belonging to this menu, not to a nested menu. */
export function menuEntry(menu: HTMLElement, direction: "first" | "last"): HTMLElement | undefined {
  const entries = menu.querySelectorAll<HTMLElement>(
    '[role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"]',
  )
  const ordered = Array.from(entries)
  if (direction === "last") ordered.reverse()
  return ordered.find(entry =>
    entry.closest('[role="menu"]') === menu &&
    !entry.hidden && !entry.hasAttribute("data-disabled") &&
    entry.getAttribute("aria-disabled") !== "true",
  )
}

/** Shared paint for dropdown menus; the caller supplies its stacking layer. */
export const MENU_PANEL = "relative min-w-[11rem] overflow-y-auto rounded-surface border border-rule bg-panel p-1 text-body text-ink shadow-raised focus:outline-none"

/**
 * HOW TALL A MENU MAY BE, in the one place both menus ask.
 *
 * The primitive measures the room from the WINDOW's edge and publishes it on
 * the positioner (`--kb-popper-content-available-height`) — but this app's
 * header, and a phone's strip along the foot, stand OVER that edge. A menu
 * placed against the top therefore draws its first entries behind the header:
 * painted, counted, and pressable by nothing. The cap moves the menu's near
 * edge clear of the chrome, and `MENU_PANEL`'s scroll makes the rest reachable.
 *
 * `placement` is the primitive's answer rather than the one asked for: a menu
 * is `bottom-start` until it flips. The downward arm reserves the foot strip
 * because a menu that hangs below a row in the last part of the window has the
 * same problem at the other edge.
 */
export const menuMaxHeight = (placement: string): string =>
  placement.startsWith("top")
    ? "max(0px, calc(var(--kb-popper-content-available-height) - var(--height-chrome)))"
    : "max(0px, calc(var(--kb-popper-content-available-height) - var(--height-bottom-chrome, 0px)))"

/** One entry. `olai-menu-item` is not paint — it is the hook `./all.css` hangs
 *  the forced-colours band on. The band IS the walk: `data-[highlighted]` is
 *  where the keyboard is standing and where a pointer is hovering, and
 *  `bg-ink/8` is an author background, which Windows High Contrast throws away
 *  along with every other one — leaving a menu whose entries are all exactly
 *  alike. There is no `focus:outline-none` here any more: it was dead the day
 *  it was written (`@olai/appearance/chrome.css` is unlayered and its ring
 *  outranks every utility), and the ring it was aimed at is the one indicator
 *  in this app that forced colours does not delete. */
export const MENU_ITEM = "olai-menu-item cursor-pointer rounded-control px-2.5 py-1 text-left text-ink hover:bg-ink/5 data-[highlighted]:bg-ink/8"
