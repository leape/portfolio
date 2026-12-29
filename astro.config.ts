import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import { createHash } from 'node:crypto';
import { inlineScripts } from './src/scripts/inline';
import contentChecks from './src/integrations/content-checks';

const sha256 = (source: string) =>
  `sha256-${createHash('sha256').update(source, 'utf8').digest('base64')}` as const;

export default defineConfig({
  site: 'https://lea-perchermeier.de',
  trailingSlash: 'always',
  build: { format: 'directory' },
  integrations: [react(), contentChecks()],
  // No code highlighting on the site; Shiki's inline styles would conflict with the CSP.
  markdown: { syntaxHighlight: false },
  i18n: {
    locales: ['de', 'en'],
    defaultLocale: 'en',
    routing: {
      prefixDefaultLocale: true,
      // The root page picks the language itself (src/pages/index.astro).
      redirectToDefaultLocale: false,
    },
  },
  // Content Security Policy as <meta> tag (GitHub Pages cannot send headers).
  // Astro hashes its own scripts and styles; inline style attributes are allowed
  // because the design system sets --ds-tone through the style attribute.
  security: {
    csp: {
      algorithm: 'SHA-256',
      directives: [
        "default-src 'self'",
        "img-src 'self' data:",
        "font-src 'self'",
        // LeAI usage counting (src/lib/leai/stats.ts), Lea's own endpoint at all-inkl.
        "connect-src 'self' https://stats.lea-perchermeier.de",
        "media-src 'self'",
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self'",
      ],
      scriptDirective: {
        // Astro hashes bundled scripts itself; these are the is:inline ones.
        hashes: inlineScripts.map(sha256),
      },
      styleDirective: {
        resources: ["'self'", { resource: "'unsafe-inline'", kind: 'attribute' }],
      },
    },
  },
});
