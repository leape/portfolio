/**
 * Loads and validates all content from src/content/ (design.md, "Content Model").
 * Used by the pages at build time, the content-checks integration and the tests.
 * Reading the files on every call keeps the dev server fresh; the build caches.
 */
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join, relative } from 'node:path';
import { parse } from 'yaml';
import type { z } from 'zod';
import { checkContent, type ContentBundle, type Issue, type Mode } from './checks';
import * as schema from './schema';

export const contentDir = join(process.cwd(), 'src', 'content');

export class ContentError extends Error {
  constructor(readonly issues: Issue[]) {
    super(
      `Content has ${issues.length} error(s):\n` +
        issues.map((i) => `  ✗ ${i.where}: ${i.message}`).join('\n'),
    );
    this.name = 'ContentError';
  }
}

function readYaml<S extends z.ZodType>(
  file: string,
  type: S,
  issues: Issue[],
  root: string,
): z.infer<S> | undefined {
  const where = relative(root, file);
  let raw: unknown;
  try {
    raw = parse(readFileSync(file, 'utf8'));
  } catch (error) {
    issues.push({ level: 'error', where, message: `Cannot read YAML: ${String(error)}` });
    return undefined;
  }
  const result = type.safeParse(raw);
  if (!result.success) {
    for (const issue of result.error.issues) {
      const path = issue.path.join('.');
      issues.push({
        level: 'error',
        where: path ? `${where} › ${path}` : where,
        message: issue.message,
      });
    }
    return undefined;
  }
  return result.data;
}

/** Reads and validates every content file. Returns the bundle only if all files are valid. */
export function readContent(root = contentDir): { bundle?: ContentBundle; issues: Issue[] } {
  const issues: Issue[] = [];
  const file = (name: string) => join(root, name);

  const profile = readYaml(file('profile.yaml'), schema.profile, issues, root);
  const cv = readYaml(file('cv.yaml'), schema.cv, issues, root);
  const skills = readYaml(file('skills.yaml'), schema.skills, issues, root);
  const metrics = readYaml(file('metrics.yaml'), schema.metrics, issues, root);
  const leai = readYaml(file('leai.yaml'), schema.leai, issues, root);
  const internalAssetsFile = file('internal-assets.yaml');
  const internalAssets = existsSync(internalAssetsFile)
    ? readYaml(internalAssetsFile, schema.internalAssets, issues, root)
    : { assets: [] };

  const projectDir = file('projects');
  const projects: schema.Project[] = [];
  for (const name of readdirSync(projectDir)
    .filter((n) => n.endsWith('.yaml'))
    .sort()) {
    const project = readYaml(join(projectDir, name), schema.project, issues, root);
    if (!project) continue;
    if (`${project.slug}.yaml` !== name) {
      issues.push({
        level: 'error',
        where: `projects/${name}`,
        message: `File name must match slug "${project.slug}"`,
      });
    }
    // Hidden drafts are validated but never reach pages, LeAI or the content checks.
    if (!project.hidden) projects.push(project);
  }
  projects.sort((a, b) => a.order - b.order);

  if (!profile || !cv || !skills || !metrics || !leai || !internalAssets || issues.length > 0) {
    return { issues };
  }
  return { bundle: { profile, cv, skills, metrics, projects, internalAssets, leai }, issues };
}

/** Mode of the current build: release only for the public build (Requirement 11.4). */
export function currentMode(): Mode {
  return process.env['PUBLIC_INDEXING'] === 'true' ? 'release' : 'draft';
}

/** Schema validation plus cross-entry checks. */
export function validateContent(root = contentDir, mode: Mode = currentMode()): Issue[] {
  const { bundle, issues } = readContent(root);
  return bundle ? [...issues, ...checkContent(bundle, mode)] : issues;
}

let cached: ContentBundle | undefined;

/** Validated content for pages. Throws on schema errors; checks run in the integration. */
export function getContent(): ContentBundle {
  if (cached && import.meta.env?.PROD) return cached;
  const { bundle, issues } = readContent();
  const errors = issues.filter((i) => i.level === 'error');
  if (!bundle || errors.length > 0) throw new ContentError(errors);
  cached = bundle;
  return bundle;
}
