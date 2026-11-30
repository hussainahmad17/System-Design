// Scroll behaviour for lists that change in place (sort, filter, next page).
//
// React Router's <ScrollRestoration /> jumps to the top of the page on every navigation,
// and changing ?sort= or ?after= counts as one. For a list that updates in place that is
// wrong: the visitor loses their place. These two helpers replace the jump.

/** Pass to setSearchParams: change the URL, but stay where you are on the page. */
export const KEEP_SCROLL = { preventScrollReset: true } as const;

/** Bring an element to the top of the screen: glide there, or jump if the visitor asked for less motion. */
export function scrollToStart(el: HTMLElement | null) {
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  el?.scrollIntoView({ block: "start", behavior: calm ? "auto" : "smooth" });
}
