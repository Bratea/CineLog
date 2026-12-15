export const DESIGN_WIDTH = 420
export const DESKTOP_BREAKPOINT = 520

let cachedViewportWidth: number | null = null

function updateCachedViewportWidth() {
  if (typeof window === 'undefined') return
  cachedViewportWidth = window.visualViewport?.width ?? window.innerWidth
}

if (typeof window !== 'undefined') {
  updateCachedViewportWidth()
  window.addEventListener('resize', updateCachedViewportWidth, { passive: true })
  window.visualViewport?.addEventListener('resize', updateCachedViewportWidth, { passive: true })
}

/** Converts a design-pixel constant into the same responsive unit used by CSS. */
export function designRem(value: number): string {
  return `${value}rem`
}

/** Returns the rendered CSS-pixel size of a design-pixel constant. */
export function designPx(value: number): number {
  if (typeof window === 'undefined') return value
  const viewportWidth = cachedViewportWidth ?? window.visualViewport?.width ?? window.innerWidth
  const scale = viewportWidth <= DESKTOP_BREAKPOINT
    ? viewportWidth / DESIGN_WIDTH
    : 1
  return value * scale
}
