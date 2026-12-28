/**
 * External links open in a new tab (Lea, 28.12.2026). Kept free of other imports so the
 * React islands can use it without pulling in the UI strings.
 */
const ownOrigin = 'https://lea-perchermeier.de';

/** An absolute http(s) URL on another host than the site itself. */
export function isExternal(href: string): boolean {
  if (!/^https?:\/\//i.test(href)) return false;
  return new URL(href).origin !== ownOrigin;
}

/** Link attributes for a new tab; empty for internal, mailto and anchor links. */
export function externalAttrs(href: string): { target?: '_blank'; rel?: string } {
  return isExternal(href) ? { target: '_blank', rel: 'noopener noreferrer' } : {};
}
