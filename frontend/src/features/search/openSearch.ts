export const OPEN_SEARCH_EVENT = 'nivasos:open-search'

/** Opens search from anywhere (the home screen's search bar, a keyboard shortcut). */
export function openSearch() {
  window.dispatchEvent(new Event(OPEN_SEARCH_EVENT))
}
