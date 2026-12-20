import type { AstroIntegration } from 'astro';
import { contentDir, currentMode, validateContent } from '../lib/content/load';

/**
 * Runs the content checks (design.md, "Inhaltsprüfungen") before every build and
 * when the dev server starts. Errors fail the build; in dev they are only logged
 * so work in progress stays visible.
 */
export default function contentChecks(): AstroIntegration {
  return {
    name: 'portfolio:content-checks',
    hooks: {
      // Content is read with node:fs, not imported, so Vite does not see changes.
      // Watch src/content in dev, re-run the checks and reload the page.
      'astro:server:setup': ({ server, logger }) => {
        server.watcher.add(contentDir);
        server.watcher.on('change', (file) => {
          if (!file.startsWith(contentDir)) return;
          for (const issue of validateContent()) {
            const log = issue.level === 'error' ? logger.error : logger.warn;
            log.call(logger, `${issue.where}: ${issue.message}`);
          }
          server.ws.send({ type: 'full-reload' });
        });
      },
      'astro:config:setup': ({ command, logger }) => {
        if (command !== 'build' && command !== 'dev') return;
        const mode = currentMode();
        const issues = validateContent(undefined, mode);
        const errors = issues.filter((i) => i.level === 'error');
        for (const issue of issues.filter((i) => i.level === 'warning')) {
          logger.warn(`${issue.where}: ${issue.message}`);
        }
        for (const issue of errors) logger.error(`${issue.where}: ${issue.message}`);
        if (errors.length > 0 && command === 'build') {
          throw new Error(`Content checks failed (${errors.length} error(s), mode "${mode}")`);
        }
        logger.info(
          `Content checks (${mode}): ${errors.length} error(s), ${issues.length - errors.length} warning(s)`,
        );
      },
    },
  };
}
