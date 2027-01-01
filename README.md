# Portfolio

Portfolio of Lea Perchermeier, Design Engineer for design systems. A static website in German and
English at [lea-perchermeier.de](https://lea-perchermeier.de), built with
[Astro](https://astro.build/) and styled with Lea's own
[`@leape/design-system`](https://github.com/leape/design-system).

**Status:** home page, case studies, CV, LeAI and the legal pages are built. Texts and metrics are
being finalised. Still open: the portfolio PDF.

## How it works

### Home page and subpages side by side

The home page has three blocks: work, about (with skills and milestones) and contact. A navigation
rail sits on the left from 48rem and at the bottom below. Case studies and the CV lie on a screen
to the right of the home page: opening one pushes the home page out to the left, "← Home" at the top
left, Escape and the browser's Back slide back. Every case study is rendered at build time into an
inert `<template>`, so opening one needs no request. The address changes to the page's own URL
(`/<lang>/work/<slug>/`), so it can be shared. The slide uses the View Transitions API; reduced
motion gets a short fade, and browsers without the API switch instantly. Without JavaScript the same
links lead to standalone pages with the same bar.

### LeAI

LeAI is Lea's digital persona: a chat that answers as Lea and links to the evidence on the page.
The answers are written in advance (`src/content/leai.yaml`). LeAI does not use an LLM, so it
cannot invent anything, needs no third party and can be tested. The site states this next to the
field.

The matcher (`src/lib/leai/match.ts`) normalises the input, accepts small typos and treats an exact
match with a question or one of its variants as the best hit. If no prepared answer fits, LeAI
searches the whole site content (`src/lib/leai/index.ts`). If nothing fits, it says so and offers
other questions. Without JavaScript the form leads to `/<lang>/ask/` and the suggestions are plain
links.

### Case studies

Every case study follows the same short grid: overview with role and metrics, problem, one to three
changes with decision and constraint, takeaways. The schema enforces the grid, so every case study
can be scanned the same way. Changes can show an image, a slideshow, a video or a live playground.

The playgrounds in the DB Design System case study use the real DB UX button and the whitelabel
tokens of `@db-ux/core-foundations`, with the portfolio's own red as brand colour. The tokens are
scoped to `.db-playground` and never reach the rest of the site.

### Skills

The skill explorer on the home page shows the core skills and tools. Picking one shows where and how
Lea used it and links to the project section that proves it. Every skill needs at least one valid
evidence link, otherwise the build fails. The CV lists all skills.

### Languages, colour scheme, motion

Every page exists under `/de/` and `/en/` with the same path. The root page sends visitors to the
language they chose before, otherwise to the first matching browser language, otherwise to English.
It sets no cookies. The settings menu switches language and colour scheme. The colour scheme follows
the system until a visitor picks one. Animations follow the motion levels of the design system and
`prefers-reduced-motion`.

### Play mode

The site hides a few Easter eggs. The egg hunt they belong to can be switched off in the settings
menu. The code is in `src/lib/play/` and `src/scripts/play.ts`.

### CV and print

The CV exists as a web page (`/<lang>/cv/`) and as a print layout for A4 (`/<lang>/print-cv/`),
saved as PDF through the browser's print dialogue. Both use `src/content/cv.yaml`.

## Quality

- **Accessibility:** Playwright runs axe on the pages in both languages and both colour schemes.
  Interactive parts work with the keyboard, and the site works without JavaScript.
- **Content checks:** Zod schemas and checks in `src/lib/content/` run before every build and when
  the dev server starts. They check both languages in every text, the case study grid, evidence
  links, approved metrics, forbidden internal hosts in links and released internal media. In a build
  an error fails the build. In dev it is only logged, so work in progress stays visible.
- **Security:** a strict Content Security Policy as `<meta>` tag (GitHub Pages sends no headers),
  no external requests, fonts are self-hosted. The contact address is not in the static HTML. A
  script puts it together in the browser.
- **Privacy:** no tracking, no cookies. `localStorage` only keeps the chosen language (`lang`),
  the colour scheme (`theme`) and the state of the play mode (`play`).
- **Metadata:** title, description, canonical, `hreflang`, Open Graph and Twitter tags on every
  page, with one 1200 × 630 preview image for both languages.

## Where things are

| What                                         | Where                              |
| -------------------------------------------- | ---------------------------------- |
| Name, role, hero, about, contact             | `src/content/profile.yaml`         |
| Case studies, one file each                  | `src/content/projects/<slug>.yaml` |
| Images and videos of a case study            | `src/assets/work/<slug>/`          |
| Skills, tools, synonyms, evidence            | `src/content/skills.yaml`          |
| Metrics with source, date and approval       | `src/content/metrics.yaml`         |
| CV entries                                   | `src/content/cv.yaml`              |
| LeAI questions, variants and answers         | `src/content/leai.yaml`            |
| Release list for internal media              | `src/content/internal-assets.yaml` |
| Interface texts (labels, buttons), DE and EN | `src/i18n/ui.ts`                   |
| Schemas and content checks                   | `src/lib/content/`                 |
| Home page                                    | `src/pages/[lang]/index.astro`     |
| Case study blocks                            | `src/components/case/`             |
| Subpage screen and its slide                 | `src/components/Subpage.astro`     |
| Interactive React parts (islands)            | `src/islands/`                     |
| Page frame, meta tags                        | `src/layouts/BaseLayout.astro`     |
| Inline scripts (hashed for the CSP)          | `src/scripts/inline.ts`            |
| Site CSS                                     | `src/styles/site.css`              |
| Requirements, design decisions, tasks (DE)   | `.kiro/specs/portfolio/`           |
| Working documents (DE)                       | `docs/`                            |

Every text field has a `de` and an `en` value. A new case study is a new file in
`src/content/projects/` plus a folder in `src/assets/work/`. Changes to the design system are made in
its own repository, released as a new tag, and then the version here is raised.

## Getting started

Requirements:

- Node.js `>=22.23.4`

`@leape/design-system` is installed from its public Git repository, pinned to a release tag.

```sh
npm ci
npm run dev
```

The dev server runs at `http://localhost:4321/`.

| Command             | What it does                                             |
| ------------------- | -------------------------------------------------------- |
| `npm run dev`       | Starts the dev server                                    |
| `npm run build`     | Type-checks and builds the static site into `dist/`      |
| `npm run preview`   | Serves the built site                                    |
| `npm run typecheck` | Runs `astro check`                                       |
| `npm run lint`      | Runs ESLint and Prettier in check mode                   |
| `npm run format`    | Formats all files with Prettier                          |
| `npm test`          | Runs the unit tests (Vitest)                             |
| `npm run test:e2e`  | Runs the end-to-end and accessibility tests (Playwright) |
| `npm run check`     | Runs lint, unit tests, build and end-to-end tests        |

A release build sets `PUBLIC_INDEXING=true`. It turns on indexing, makes unapproved metrics,
unreleased internal media and `[TODO]` markers errors, and leaves out the test pages.

## Generated files

Some files are generated by scripts and committed. Run the script again after changing its input.

| Script                                 | Output                                                       |
| -------------------------------------- | ------------------------------------------------------------ |
| `scripts/generate-db-ux-tokens.mjs`    | `src/styles/db-ux/tokens.generated.css`                      |
| `scripts/extract-kdb-excerpt.mjs`      | `src/islands/knowledge/kdb-excerpt.generated.json`           |
| `scripts/capture-social-preview.mjs`   | `public/og-image.png`, `apple-touch-icon.png`, `favicon.ico` |
| `scripts/capture-docs-screenshots.mjs` | Screenshots for the DB Design System case study              |
| `scripts/capture-working-with-ai.mjs`  | Images for the "Working with AI" case study                  |

`extract-kdb-excerpt.mjs` reads a local checkout of `db-ux-design-system/core-web`. The default path
is `~/Sites/core-web/packages/agent-cli/knowledge-database`. Set `KDB_DIR` to use another one.

## Deployment

The site is built for GitHub Pages at the root of `https://lea-perchermeier.de` (`site` in
`astro.config.ts`). `.github/workflows/deploy.yml` builds the site with `withastro/action` and
publishes it with `actions/deploy-pages` on every push to `main`. It can also be started by hand.

In the repository settings, Pages uses GitHub Actions as source, the custom domain
`lea-perchermeier.de` and "Enforce HTTPS". The certificate covers `lea-perchermeier.de` and
`www.lea-perchermeier.de`. `www` redirects to the domain without `www`.

DNS is hosted at Hetzner and points to GitHub Pages:

| Record                                | Value                                               |
| ------------------------------------- | --------------------------------------------------- |
| `A` `lea-perchermeier.de`             | `185.199.108.153` to `185.199.111.153` (4×)         |
| `AAAA` `lea-perchermeier.de`          | `2606:50c0:8000::153` to `2606:50c0:8003::153` (4×) |
| `CNAME` `www`                         | `leape.github.io`                                   |
| `TXT` `_github-pages-challenge-leape` | domain verification for the GitHub account          |

Search engines may index the site only in a build with `PUBLIC_INDEXING=true`. Without it every page
has `noindex`. The live site deliberately stays on `noindex` for now.

Check the DNS with `dig lea-perchermeier.de +noall +answer` and
`dig www.lea-perchermeier.de +noall +answer`. Source:
[GitHub Docs, managing a custom domain](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site).

## Licences

The playgrounds in the DB Design System case study use parts of the DB UX Design System under
Apache-2.0. Details are in [`licenses/DB-UX-NOTICE.md`](licenses/DB-UX-NOTICE.md). The fonts are
licensed under the SIL Open Font License 1.1 (see `licenses/`).
