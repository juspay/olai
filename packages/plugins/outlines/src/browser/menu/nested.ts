/**
 * THE SUBMENU PANELS OPEN UNDER ONE LEVEL OF THE `•••` MENU, at any depth —
 * this menu's own record of them.
 *
 * A submenu is portalled beside its parent rather than inside it
 * (`./Panel.tsx`), so a press in one is, by the DOM, a press outside every
 * panel above it. Each level asks its record before it lets such a press shut
 * it. A panel is recorded with the level that opened it, and each level hands
 * the element on up, so the root hears of every depth.
 *
 * Each record belongs to the component that draws its level (`./Dropdown.tsx`
 * for the root, `./Panel.tsx`'s `Sub` for a submenu) and goes with it. An
 * entry belongs to the submenu panel's own mount: it is taken out when that
 * panel unmounts.
 *
 * Plain data rather than a signal: it is read only inside event handlers.
 */
export interface NestedMenus {
  /** Whether `target` is inside a submenu panel open under this level. */
  readonly holds: (target: EventTarget | null) => boolean
  /** Record a submenu panel at this level and every level above. The returned
   *  function takes it out again. */
  readonly record: (panel: Element) => () => void
}

export const nestedMenus = (parent?: NestedMenus): NestedMenus => {
  const open = new Set<Element>()
  return {
    holds: (target) => target instanceof Node && [...open].some((panel) => panel.contains(target)),
    record: (panel) => {
      open.add(panel)
      const above = parent?.record(panel)
      return () => {
        open.delete(panel)
        above?.()
      }
    },
  }
}
