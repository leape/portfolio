/**
 * Gentle reveal of page sections (Input Lea 20.12.2026): a fade with a slight rise when a
 * section scrolls into view. Only sections that start below the visible area are hidden
 * first, so nothing visible flickers. Follows the design system motion levels: at
 * "reduced" only the fade is used (CSS), at "off" nothing is animated.
 */
import { motionLevel } from '@leape/design-system/motion';

export function initReveal(root: ParentNode = document) {
  const targets = [...root.querySelectorAll<HTMLElement>('[data-reveal]')];
  if (targets.length === 0 || motionLevel() === 'off' || !('IntersectionObserver' in window))
    return;

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add('is-revealed');
        observer.unobserve(entry.target);
      }
    },
    { rootMargin: '0px 0px -10% 0px', threshold: 0.05 },
  );

  for (const target of targets) {
    if (target.getBoundingClientRect().top < window.innerHeight) continue;
    target.classList.add('reveal-pending');
    observer.observe(target);
  }
}
