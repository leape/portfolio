import * as link from '@leape/design-system/dom/link';

/**
 * External links open in a new tab (Lea, 28.12.2026). The detection comes from the design
 * system; this file only sets the site's own origin. Kept free of other imports so the React
 * islands can use it without pulling in the UI strings.
 */
const ownOrigin = 'https://lea-perchermeier.de';

/** An absolute http(s) URL on another host than the site itself. */
export const isExternal = (href: string) => link.isExternal(href, ownOrigin);

/** Link attributes for a new tab; empty for internal, mailto and anchor links. */
export const externalAttrs = (href: string) => link.externalAttrs(href, ownOrigin);
