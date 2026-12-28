# Implementation Plan

Zuerst entsteht das Fundament: Gerüst, Design System, Schemas und Prüfungen. Danach folgen die Kern-Site mit Startseite, Case Studies, Skills und CV, anschließend die PDFs und die QA. Die Texte entstehen gemeinsam mit Lea parallel ab Aufgabe 5. LeAI Stufe 2 und der Deploy-Workflow kommen zum Schluss.

Jeder Schritt endet in lauffähigem Code. Unteraufgaben mit `*` sind optionale Tests. Commits gibt es nur auf Leas Anweisung.

- [x] 1. Projekt aufsetzen
  - [x] 1.1 Astro mit TypeScript (strict), React-Integration, ESLint, Prettier, `.npmrc` mit `save-exact=true`, Vitest und Playwright
    - Skripte `dev`, `build`, `preview`, `check`, `test`, `test:e2e`
    - Lint-Regeln: kein `console.*` außer `console.error`, kein `dangerouslySetInnerHTML`, kein `fetch` zu fremden Origins
    - `.gitignore` um `test-results/` und `playwright-report/` ergänzen
    - _Requirements: 12.1_
  - [x] 1.2 Design-System-Paket einbinden und `components.css` vor `src/styles/site.css` laden
    - Eingebunden als `github:leape/design-system#v0.1.0` (Release-Commit `c418f88`, privates Repo, Zugriff per SSH)
    - _Requirements: 9.1_
  - [x] 1.3 i18n mit `locales: ['de','en']` und `prefixDefaultLocale: true`; `BaseLayout` mit `lang`, `hreflang`, `x-default`, Meta-Description und Open Graph
    - `/index.astro` leitet per Inline-Skript nach `navigator.languages` weiter, ohne JavaScript bleibt eine Auswahlseite mit zwei Links
    - _Requirements: 7.1, 7.3, 7.4_
  - [x] 1.4 `SiteNav` mit Ankern (Projekte, Skills, Über mich, Kontakt) und `/cv/`, `LanguageSwitch` auf dieselbe Route, `ThemeSwitch` (`SegmentedControl`, `data-theme`, `localStorage`, Inline-Skript vor dem ersten Paint)
    - _Requirements: 1.1, 7.2, 9.3, 9.4_
  - [x] 1.5 `noindex` über `PUBLIC_INDEXING` (Standard: alles außer `true`) und CSP als Meta-Tag
    - Gelöst mit Astros `security.csp`; Inline-Skripte stehen in `src/scripts/inline.ts` und werden in `astro.config.ts` gehasht (Entscheidung in `design.md`)
    - _Requirements: 10.4, 10.5, 11.4_
  - [x] 1.6 Platzhalter-Seiten für alle Routen aus dem Design, Impressum und Datenschutz mit Platzhaltertext
    - _Requirements: 10.6_

- [ ] 2. Design System erweitern (im Repo `design-system`, neues Tag `v0.2.0`)
  - [ ] 2.1 Typografie-Tokens ergänzen: Die Stufen `--ds-text-xs` bis `--ds-text-3xl`, Gewichte, Zeilenhöhen und Laufweiten gibt es schon. Es fehlen größere Display-Stufen für Hero und Case-Study-Titel, mobile first, mit Vorschlag zur Abstimmung mit Lea
    - _Requirements: 9.1, 9.2, 9.5_
  - [ ] 2.2 Layout-Tokens: Container-Breiten und Abschnittsabstände
    - _Requirements: 9.2, 9.5_
  - [ ] 2.3 Komponenten `Metric` (Wert, Label, Quelle, Kennzeichnung „geschätzt“) und `Badge`, mit Doku, Playground und Tests nach den Konventionen des Repos
    - _Requirements: 6.1, 6.2, 9.2_
  - [ ] 2.4 Tag `v0.2.0` im Design-System-Chat veröffentlichen und im Portfolio auf `#v0.2.0` anheben
    - Vor dem Taggen Lea fragen, weil ein Tag nach außen sichtbar wird
    - _Requirements: 9.1_

- [x] 3. Content-Modell und Prüfungen
  - [x] 3.1 Zod-Schemas in `src/lib/content/schema.ts` für `profile`, `projects`, `skills`, `metrics`, `cv` und den Typ `I18n` nach dem Content Model
    - _Requirements: 4.1, 4.2, 4.3, 5.1, 5.2, 6.1, 7.5_
  - [x] 3.2 Prüfungen aus der Tabelle „Inhaltsprüfungen“ (ohne die LeAI-Prüfungen) in `src/lib/content/checks.ts`, ausgeführt von der Integration `src/integrations/content-checks.ts` bei `build` und `dev`
    - Modus `release` (bei `PUBLIC_INDEXING=true`): nicht freigegebene Kennzahlen, interne Medien ohne Freigabe und `[TODO]` sind Fehler. Im Modus `draft` sind es Warnungen.
    - _Requirements: 2.2, 2.7, 4.4, 5.5, 6.3, 7.5, 11.1, 11.3_
  - [x] 3.3 `internal-assets.yaml` mit Schema (Datei, Herkunft, Freigabe durch Lea, Datum)
    - _Requirements: 11.3_
  - [ ]* 3.4 Tests für die Inhaltsprüfungen mit gültigen und ungültigen Beispieldaten, je Prüfung mindestens ein Fehlerfall
    - _Requirements: 4.4, 6.3, 7.5, 11.1_

- [x] 4. Startseite und Prompt-Bereich (LeAI Stufe 1)
  - [x] 4.1 `PromptArea`: Name, Rolle, Intro-Zeile, Formular `GET /[lang]/ask/` mit `Input` und vier Vorschlägen als Links (`Button asChild`), dauerhafter Hinweis zu LeAI, Slot für das Visual
    - _Requirements: 1.2, 1.3, 13.1, 13.2, 13.4_
  - [x] 4.2 Seite `/[lang]/ask/`: ehrlicher Hinweis, dass bisher nur die Vorschläge beantwortet werden, dazu die Vorschläge, die Navigation und der Anker `#job-match` mit Hinweis auf Stufe 2
    - _Requirements: 13.3_
  - [x] 4.3 Abschnitte der Startseite in der festgelegten Reihenfolge mit Ankern
    - `ProjectCard` mit Titel, Einzeiler und höchstens einer Kennzahl
    - Das Fokusprojekt erhält die größte Fläche
    - _Requirements: 1.4, 1.5, 1.6, 1.7_
  - [ ]* 4.4 E2E-Tests: Vorschläge funktionieren ohne JavaScript, das Formular führt zu `/ask/`, die Reihenfolge der Abschnitte stimmt
    - _Requirements: 1.4, 1.7, 13.2, 13.3_

  - [x] 4.5 Chat im Dialog (Input Lea 20.12.2026): Ein Klick oder Enter auf den Prompt öffnet den Chat in einem modalen Dialog (DS `Dialog`), nicht schon beim Fokussieren. Vorschläge starten den Chat und sind ohne JavaScript Links. Antworten kommen aus `src/content/leai.yaml` mit Freigabe-Flag, und Links in Antworten schließen den Dialog und navigieren. Tests in `tests/e2e/leai.spec.ts`, inklusive axe bei offenem Dialog
    - _Requirements: 1.3, 13.1–13.7_

  - [x] 4.6 Interaktiver Chat (Input Lea 20.12.2026): größerer Dialog, drei Punkte als Schreib-Hinweis, Matcher für freie Fragen (`src/lib/leai/match.ts`: Normalisierung, Stoppwörter, ein Tippfehler, Rückfrage bei Mehrdeutigkeit), Vorschläge beim Tippen und Folgefragen nach jeder Antwort. Dazu Fragenkatalog mit 18 Antworten in `leai.yaml` (Entwürfe, `approved: false`) und Testbank über alle Fragen und Varianten (`tests/unit/leai.test.ts`)
    - _Requirements: 13.4, 13.4a–13.4d_

  - [x] 4.7 Avatare und Rückfragen (Input Lea 20.12.2026): Leas Profilbild als Avatar von LeAI (Ausschnitt aus dem alten Portfolio, `src/assets/leai/lea-avatar.jpg`, als WebP ausgeliefert), Lucide-Icon `User` für Besucher*innen, dunklerer Backdrop. Kann LeAI eine Frage nicht direkt beantworten, stehen passende Fragen direkt in der Sprechblase. Ein einzelnes gemeinsames Wort reicht nicht mehr für einen Treffer
    - _Requirements: 13.4, 13.6_

  - [x] 4.8 Chat reagiert auf alle Inhalte (Input Lea 20.12.2026): Wörter werden nach Seltenheit gewichtet (IDF), damit Vorschläge besser zur Frage passen. Passt keine vorbereitete Antwort, durchsucht LeAI den Suchindex aus Projekten, Skills, Tools, CV und Über mich (`src/lib/leai/index.ts`) und verlinkt bis zu drei Stellen
    - _Requirements: 13.4e_

- [ ] 5. Case-Study-Template und Fokusprojekt
  - [x] 5.1 Komponenten `CaseTitle`, `FactSheet`, `ProblemBlock`, `ChangeList` (Badge „vollständig eigene Arbeit“, Absatz zum KI-Einsatz), `ImpactBlock`, `Contribution`, `SkillChips`, `Media`
    - _Requirements: 2.4, 2.7, 4.1, 4.2, 4.3, 4.5, 4.6_
  - [x] 5.2 Route `/[lang]/work/[slug]/` mit Navigation zum vorigen und nächsten Projekt
    - _Requirements: 4.1_
  - [x] 5.3 `db-ux-design-system.yaml` mit Struktur und Platzhaltertexten aus `docs/anteil-design-system.md`, Rolle „Design Lead Design System“, Zeitraum „2022–heute“
    - _Requirements: 2.1, 2.3_
  - [ ] 5.4 `kiro.yaml` und `figma-plugins.yaml` mit Platzhaltern, `supports` gesetzt, Icon Exporter nur als Nebenpunkt
    - _Requirements: 2.1, 2.2, 2.4, 2.5, 2.7_

  - [x] 5.5 Projekt-Overlay (Input Lea 20.12.2026): Case Studies öffnen auf der Startseite in einem Overlay über volle Höhe und Breite, mit X schließbar. Escape und der Zurück-Button schließen ebenfalls. Die Adresse wechselt auf die Case-Study-URL, die Inhalte kommen aus vorgerenderten `<template>`s. Querverlinkungen (`related`), „Alle Projekte“ und Lebenslauf am Ende jeder Case Study, ohne JavaScript normale Seiten. Tests in `tests/e2e/case.spec.ts`
    - _Requirements: 4.1–4.6_

  - [x] 5.6 Navigation-Rail (Input Lea 20.12.2026): schwebende Navigation mit Logo, Sprungmarken, LeAI-Button und Einstellungs-Icon für Sprache und Farbschema, auch über dem Overlay. Dafür öffnet das Overlay nicht modal, und der Rest der Seite ist `inert`. LeAI hat einen einzigen Dialog in der Rail, den der Prompt auf der Startseite per Event öffnet. Der Abschnitt Projekte beginnt direkt mit dem Fokusprojekt. Tests in `tests/e2e/rail.spec.ts`
    - _Requirements: 1.1_
  - [x] 5.7 Visuals je Änderung (Input Lea 20.12.2026): optionales Feld `visual` an `changes` (Playground oder Bild, `media.src` auch je Sprache). Im DB Design System zwei Playgrounds (adaptive Foundation: Farbmodus, Farbkontext, Dichte; Button mit Properties, Whitelabel-Button mit DB-Theme-Tokens, Schrift und Icons Whitelabel) und ein Screenshot der Button-Doku (de/en). Überarbeitet (Input Lea 21.12.2026): Whitelabel-Tokens mit eigenem Marken-Rot statt DB-Theme-Werten, Farbkontext `informational` statt `brand`, ein gemeinsames interaktives Code-Panel als einzige Steuerung (Werte per Popover, Button mit fünf Whitelabel-Icons), Layout Beispiel | Code, und eine Slideshow (`kind: images`) mit Doku-Screenshots zu Farb-Tokens, Button und Templates je Sprache. Tests in `tests/e2e/case-visuals.spec.ts`
    - _Requirements: 4.3, 7.5, 11.3_

- [ ] 6. Skills, CV, About, Kontakt
  - [ ] 6.1 `skills.yaml` mit Kompetenzfeldern, Tools nach Kategorie, Synonymen auf Deutsch und Englisch und Belegen; dazu `uncovered`
    - _Requirements: 5.1, 5.2, 5.5, 5.6_
  - [ ] 6.2 `SkillProfile` auf der Startseite (Kurzfassung) und vollständig auf `/cv/`, jeder Skill mit Link zu seinen Belegen
    - _Requirements: 1.4, 5.3, 5.5_
  - [ ] 6.3 `cv.yaml` aus `export-portfolio-alt/content/seiten/lea/` übernehmen und aktualisieren (Design Lead des DB UX Design Systems seit 2022), Route `/[lang]/cv/`
    - _Requirements: 1.3_
  - [ ] 6.4 `profile.yaml` mit Hero, About nach Muster und Kontakt (`hallo@lea-perchermeier.de`)
    - _Requirements: 1.2, 1.6_

- [ ] 7. Medien und frühere Projekte
  - [ ] 7.1 `scripts/optimize-media.ts`: kopiert nur referenzierte Medien aus dem Archiv, kodiert Videos neu und erzeugt Poster
    - _Requirements: 3.3, 12.4_
  - [ ] 7.2 `aldi-sued-digital.yaml`, `stihl.yaml` (zusammengefasst aus drei Projekten) und `riese-mueller.yaml` mit Texten aus dem Archiv im neuen Raster und dem Design-System-Anteil hervorgehoben
    - _Requirements: 3.1, 3.2, 3.3, 3.4_
  - [ ] 7.3 Bilder über `<Picture>` mit AVIF/WebP, Videos ohne Autoplay, bei `reduced` nur das Poster
    - _Requirements: 4.5, 9.4_

- [ ] 8. PDF-Fassungen
  - [ ] 8.1 Print-Routen `/[lang]/print/` (Portfolio) und `/[lang]/print-cv/` mit Print-Stylesheet für A4, Seitenumbrüche und sichtbaren Link-URLs
    - _Requirements: 8.1, 8.2, 8.3_
  - [ ] 8.2 `scripts/build-pdf.ts`: rendert mit Playwright/Chromium aus `astro preview` die Dateien `dist/[lang]/portfolio.pdf` und `dist/[lang]/cv.pdf`
    - _Requirements: 8.1, 8.3_
  - [ ] 8.3 Download-Links auf jeder Sprachversion
    - _Requirements: 8.4_
  - [ ]* 8.4 Tests: Die PDFs existieren, sind A4 und enthalten alle Case-Study-Titel
    - _Requirements: 8.1, 8.3_

- [ ] 9. QA
  - [ ] 9.1 axe-Prüfung mit Playwright über alle Seiten × 2 Sprachen × 2 Themes als Teil von `check`
    - _Requirements: 10.1, 10.2_
  - [ ] 9.2 E2E-Tests: Sprachwechsel auf dieselbe Route, Weiterleitung von `/`, Theme-Wahl bleibt erhalten, kein horizontales Scrollen bei 320 px
    - _Requirements: 7.2, 7.4, 9.3, 9.5_
  - [ ] 9.3 Lighthouse-Skript für den lokalen Build mit Zielwert 95, Ergebnisse in `docs/` festhalten
    - _Requirements: 10.3_
  - [ ] 9.4 Prüfung, dass `dist/` keine Drittanbieter-Ressourcen und keine Cookies enthält
    - _Requirements: 10.4_

- [ ] 10. Texte und Kennzahlen mit Lea (parallel ab Aufgabe 5)
  - [ ] 10.1 Hero, About und Titel der Case Studies nach `docs/leitlinien-portfolio.md` auf Deutsch und Englisch abstimmen
    - _Requirements: 1.2, 1.6, 4.1_
  - [ ] 10.2 Case Study DBDS: Leitentscheidung, Problem, Änderungen, Impact
    - _Requirements: 2.3, 4.2, 4.3_
  - [ ] 10.3 Case Studies Kiro und Plugins, jeweils mit KI-Einsatz und eigener Entscheidung
    - _Requirements: 2.4, 2.7_
  - [ ] 10.4 Kennzahlen erheben und freigeben: Figma Analytics, Messungen an den internen Plugins, Umfang von Power, KDB und Doku
    - _Requirements: 6.1, 6.2, 6.3_
  - [ ] 10.5 Medien auswählen, interne Screenshots in `internal-assets.yaml` freigeben
    - _Requirements: 11.2, 11.3_
  - [ ] 10.6 Impressum und Datenschutz mit echten Angaben
    - _Requirements: 10.6_

- [ ] 11. LeAI Stufe 2
  - [ ] 11.1 Schema für `leai/` und Build von `leai.de.json` und `leai.en.json`; Fragenkatalog zu Leas Themen
    - _Requirements: 13.7_
  - [ ] 11.2 Matcher als reine Funktion: Normalisierung, Stoppwörter, Synonyme, Levenshtein ≤ 1 ab 5 Zeichen, Schwellen für Antwort, „Meintest du“ und „unbekannt“
    - _Requirements: 13.7, 13.11_
  - [ ] 11.3 Stellenabgleich: Erkennung einer eingefügten Anzeige, Abgleich mit `skills` und `uncovered`, Listen „passend“ und „nicht abgedeckt“
    - _Requirements: 13.13, 13.16_
  - [ ] 11.4 Island `LeAI.tsx` (`client:idle`) auf der bestehenden Form, `AnswerCard` mit Folgefragen, „Woher weiß ich das?“, Live-Region
    - _Requirements: 13.5, 13.8, 13.10_
  - [ ] 11.5 „Zeig es mir“: scrollen, Fokus auf die Überschrift, Spotlight, Beenden mit `Esc`, Verhalten nach Motion-Stufe
    - _Requirements: 13.9, 13.17_
  - [ ] 11.6 Mappe: Karten nur im Speicher der Seite, `Sheet`, Drucken als PDF über das Print-Stylesheet
    - _Requirements: 13.12, 13.16_
  - [ ] 11.7 Agenten-Fassung: `llms.txt`, `[lang]/profile.json`, Prompt zum Kopieren im Abschnitt Kontakt
    - _Requirements: 13.14_
  - [ ] 11.8 Testbank: Alle Varianten als Vitest-Fälle, eingebunden in `check-content.ts`
    - _Requirements: 13.15_
  - [ ]* 11.9 Unit-Tests für Matcher und Stellenabgleich: Tippfehler, gemischte Sprachen, leere Eingabe, sehr lange Eingabe
    - _Requirements: 13.7, 13.11, 13.13_
  - [ ]* 11.10 E2E- und axe-Tests für LeAI: Tastaturbedienung, Screenreader-Ansagen, Spotlight bei `reduced`
    - _Requirements: 13.9, 13.17_

- [ ] 12. Veröffentlichung vorbereiten
  - [ ] 12.1 `.github/workflows/deploy.yml` mit `npm ci`, `check`, `build` und `actions/deploy-pages`, zunächst nur `workflow_dispatch`
    - _Requirements: 12.2_
  - [ ] 12.2 Lesezugriff auf das private Design System in CI dokumentieren (Deploy Key oder Token als Secret); das Secret richtet Lea ein
    - _Requirements: 12.2_
  - [ ] 12.3 Checkliste für den Go-live in `docs/`: Repo public, `PUBLIC_INDEXING=true`, `public/CNAME`, DNS, Trigger `push` aktivieren
    - _Requirements: 11.4, 12.2, 12.3_
