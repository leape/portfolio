# Implementation Plan

Zuerst entsteht das Fundament: Gerüst, Design System, Schemas und Prüfungen. Danach folgen die Kern-Site mit Startseite, Case Studies, Skills und CV, anschließend die PDFs und die QA. Die Texte entstehen gemeinsam mit Lea parallel ab Aufgabe 5. LeAI Stufe 2 und der Deploy-Workflow kommen zum Schluss.

Jeder Schritt endet in lauffähigem Code. Unteraufgaben mit `*` sind optionale Tests. Commits gibt es nur auf Leas Anweisung.

**Stand 28.12.2026:** Der Plan ist mit dem Code abgeglichen. Wo die Umsetzung vom ursprünglichen Plan abweicht, steht das als „Stand“ unter der Aufgabe. „Entfällt“ heißt: Die Aufgabe ist durch eine spätere Entscheidung überholt und wird nicht mehr umgesetzt.

- [x] 1. Projekt aufsetzen
  - [x] 1.1 Astro mit TypeScript (strict), React-Integration, ESLint, Prettier, `.npmrc` mit `save-exact=true`, Vitest und Playwright
    - Skripte `dev`, `build`, `preview`, `check`, `test`, `test:e2e`
    - Lint-Regeln: kein `console.*` außer `console.error`, kein `dangerouslySetInnerHTML`, kein `fetch` zu fremden Origins
    - `.gitignore` um `test-results/` und `playwright-report/` ergänzen
    - _Requirements: 12.1_
  - [x] 1.2 Design-System-Paket einbinden und `components.css` vor `src/styles/site.css` laden
    - Eingebunden als `github:leape/design-system#v0.1.0`
    - Stand: Das Repo `design-system` ist öffentlich, ein Zugriff per SSH oder Token ist nicht mehr nötig. Nach dem Umschreiben der Historie zeigt `v0.1.0` auf `e1fb181`.
    - _Requirements: 9.1_
  - [x] 1.3 i18n mit `locales: ['de','en']` und `prefixDefaultLocale: true`; `BaseLayout` mit `lang`, `hreflang`, `x-default`, Meta-Description und Open Graph
    - `/index.astro` leitet per Inline-Skript nach `navigator.languages` weiter, ohne JavaScript bleibt eine Auswahlseite mit zwei Links
    - Stand: Eine frühere Wahl im Einstellungsmenü (`localStorage` `lang`) hat Vorrang vor der Browsersprache.
    - _Requirements: 7.1, 7.3, 7.4_
  - [x] 1.4 `SiteNav` mit Ankern (Projekte, Skills, Über mich, Kontakt) und `/cv/`, `LanguageSwitch` auf dieselbe Route, `ThemeSwitch` (`SegmentedControl`, `data-theme`, `localStorage`, Inline-Skript vor dem ersten Paint)
    - Stand: Abgelöst durch die Navigation-Rail (5.6). Sprache und Farbschema liegen zusammen im Einstellungsmenü (`src/islands/SettingsMenu.tsx`).
    - _Requirements: 1.1, 7.2, 9.3, 9.4_
  - [x] 1.5 `noindex` über `PUBLIC_INDEXING` (Standard: alles außer `true`) und CSP als Meta-Tag
    - Gelöst mit Astros `security.csp`; Inline-Skripte stehen in `src/scripts/inline.ts` und werden in `astro.config.ts` gehasht (Entscheidung in `design.md`)
    - _Requirements: 10.4, 10.5, 11.4_
  - [x] 1.6 Platzhalter-Seiten für alle Routen aus dem Design, Impressum und Datenschutz mit Platzhaltertext
    - _Requirements: 10.6_

- [ ] 2. Design System erweitern (im Repo `design-system`, neues Tag `v0.2.0`)
  - Stand: `Badge` gibt es seit `v0.4.0`, der Rest ist noch nicht umgesetzt. Das Portfolio nutzt `v0.4.0` (Badge, Link, Loader, Popover-Fläche, Tooltip). Die Bausteine liegen vorerst im Portfolio: Display-Schrift `--site-font-display` (Bricolage Grotesque), Container `--site-container` in `src/styles/site.css` und `src/components/MetricValue.astro`. Offen ist, ob sie ins Design System wandern.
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
  - [x]* 3.4 Tests für die Inhaltsprüfungen mit gültigen und ungültigen Beispieldaten, je Prüfung mindestens ein Fehlerfall
    - Stand: in `tests/unit/content.test.ts` (echte Inhalte, Schemas, Prüfungen, Integration)
    - _Requirements: 4.4, 6.3, 7.5, 11.1_

- [x] 4. Startseite und Prompt-Bereich (LeAI Stufe 1)
  - [x] 4.1 `PromptArea`: Name, Rolle, Intro-Zeile, Formular `GET /[lang]/ask/` mit `Input` und vier Vorschlägen als Links (`Button asChild`), dauerhafter Hinweis zu LeAI, Slot für das Visual
    - Stand: umgesetzt in `src/components/LeAI.astro` und `src/islands/LeAIChat.tsx`. Die drei Vorschläge sind Lead-Rolle, KI und gesuchte Rolle (Lea, 01.01.2027; `suggestions` in `leai.yaml`).
    - _Requirements: 1.2, 1.3, 13.1, 13.2, 13.4_
  - [x] 4.2 Seite `/[lang]/ask/`: ehrlicher Hinweis, dass bisher nur die Vorschläge beantwortet werden, dazu die Vorschläge, die Navigation und der Anker `#job-match` mit Hinweis auf Stufe 2
    - _Requirements: 13.3_
  - [x] 4.3 Abschnitte der Startseite in der festgelegten Reihenfolge mit Ankern
    - `ProjectCard` mit Titel, Einzeiler und höchstens einer Kennzahl
    - Das Fokusprojekt erhält die größte Fläche
    - Stand: Die Startseite hat drei Blöcke (Arbeit, Über mich mit Skills und Stationen, Kontakt). Das Fokusprojekt zeigt seine zwei Kapitel als Karten im Verhältnis 3:1, die beim Hover die Breite tauschen. Dazu kommt eine inaktive Karte für Tides („Coming soon“).
    - _Requirements: 1.4, 1.5, 1.6, 1.7_
  - [x]* 4.4 E2E-Tests: Vorschläge funktionieren ohne JavaScript, das Formular führt zu `/ask/`, die Reihenfolge der Abschnitte stimmt
    - Stand: in `tests/e2e/home.spec.ts`
    - _Requirements: 1.4, 1.7, 13.2, 13.3_

  - [x] 4.5 Chat im Dialog (Input Lea 20.12.2026): Ein Klick oder Enter auf den Prompt öffnet den Chat in einem modalen Dialog (DS `Dialog`), nicht schon beim Fokussieren. Vorschläge starten den Chat und sind ohne JavaScript Links. Antworten kommen aus `src/content/leai.yaml` mit Freigabe-Flag, und Links in Antworten schließen den Dialog und navigieren. Tests in `tests/e2e/leai.spec.ts`, inklusive axe bei offenem Dialog
    - _Requirements: 1.3, 13.1–13.7_

  - [x] 4.6 Interaktiver Chat (Input Lea 20.12.2026): größerer Dialog, drei Punkte als Schreib-Hinweis, Matcher für freie Fragen (`src/lib/leai/match.ts`: Normalisierung, Stoppwörter, ein Tippfehler, Rückfrage bei Mehrdeutigkeit), Vorschläge beim Tippen und Folgefragen nach jeder Antwort. Dazu Fragenkatalog mit 18 Antworten in `leai.yaml` (Entwürfe, `approved: false`) und Testbank über alle Fragen und Varianten (`tests/unit/leai.test.ts`)
    - Stand: Der Katalog umfasst inzwischen 64 Antworten, alle freigegeben.
    - _Requirements: 13.4, 13.4a–13.4d_

  - [x] 4.7 Avatare und Rückfragen (Input Lea 20.12.2026): Leas Profilbild als Avatar von LeAI (Ausschnitt aus dem alten Portfolio, `src/assets/leai/lea-avatar.jpg`, als WebP ausgeliefert), Lucide-Icon `User` für Besucher*innen, dunklerer Backdrop. Kann LeAI eine Frage nicht direkt beantworten, stehen passende Fragen direkt in der Sprechblase. Ein einzelnes gemeinsames Wort reicht nicht mehr für einen Treffer
    - _Requirements: 13.4, 13.6_

  - [x] 4.8 Chat reagiert auf alle Inhalte (Input Lea 20.12.2026): Wörter werden nach Seltenheit gewichtet (IDF), damit Vorschläge besser zur Frage passen. Passt keine vorbereitete Antwort, durchsucht LeAI den Suchindex aus Projekten, Skills, Tools, CV und Über mich (`src/lib/leai/index.ts`) und verlinkt bis zu drei Stellen
    - _Requirements: 13.4e_

- [x] 5. Case-Study-Template und Fokusprojekt
  - [x] 5.1 Komponenten `CaseTitle`, `FactSheet`, `ProblemBlock`, `ChangeList` (Badge „vollständig eigene Arbeit“, Absatz zum KI-Einsatz), `ImpactBlock`, `Contribution`, `SkillChips`, `Media`
    - Stand: zusammengefasst in `src/components/case/CaseStudy.astro` mit `CaseHero`, `ChangeVisual`, `Slideshow`, `CaseVideo` und `ThemedImage`
    - _Requirements: 2.4, 2.7, 4.1, 4.2, 4.3, 4.5, 4.6_
  - [x] 5.2 Route `/[lang]/work/[slug]/` mit Navigation zum vorigen und nächsten Projekt
    - _Requirements: 4.1_
  - [x] 5.3 `db-ux-design-system.yaml` mit Struktur und Platzhaltertexten aus Leas Notizen zu ihrem Anteil (nur lokal), Rolle „Design Lead Design System“, Zeitraum „2022–heute“
    - Stand: Die Datei heißt `db-design-system.yaml`. Die Rolle steht für den Launch im Januar 2027 in der Vergangenheit (2022–2026).
    - _Requirements: 2.1, 2.3_
  - [x] 5.4 Entfällt: `kiro.yaml` und `figma-plugins.yaml` mit Platzhaltern, `supports` gesetzt, Icon Exporter nur als Nebenpunkt
    - Stand: Ersetzt durch das zweite Kapitel des Fokusprojekts, `working-with-ai.yaml` (`tier: chapter`), mit Knowledge-Island, animierten Abläufen und Kennzahlen
    - _Requirements: 2.1, 2.2, 2.4, 2.5, 2.7_

  - [x] 5.5 Projekt-Overlay (Input Lea 20.12.2026): Case Studies öffnen auf der Startseite in einem Overlay über volle Höhe und Breite, mit X schließbar. Escape und der Zurück-Button schließen ebenfalls. Die Adresse wechselt auf die Case-Study-URL, die Inhalte kommen aus vorgerenderten `<template>`s. Querverlinkungen (`related`), „Alle Projekte“ und Lebenslauf am Ende jeder Case Study, ohne JavaScript normale Seiten. Tests in `tests/e2e/case.spec.ts`
    - Stand: Auch der CV öffnet im Overlay. Ein Projekt, das aus dem CV geöffnet wurde, kehrt beim Schließen zum CV zurück.
    - Umbau (Input Lea 01.01.2027): Statt des Overlays liegt rechts neben der Startseite ein zweiter Screen (`Subpage.astro`). Öffnen schiebt die Startseite nach links hinaus, „← Startseite“ (bzw. „← Lebenslauf“), Escape und der Zurück-Button schieben zurück. Kein X mehr. Die Einzelseiten haben dieselbe Leiste.
    - _Requirements: 4.1–4.6_

  - [x] 5.6 Navigation-Rail (Input Lea 20.12.2026): schwebende Navigation mit Logo, Sprungmarken, LeAI-Button und Einstellungs-Icon für Sprache und Farbschema, auch über dem Overlay. Dafür öffnet das Overlay nicht modal, und der Rest der Seite ist `inert`. LeAI hat einen einzigen Dialog in der Rail, den der Prompt auf der Startseite per Event öffnet. Der Abschnitt Projekte beginnt direkt mit dem Fokusprojekt. Tests in `tests/e2e/rail.spec.ts`
    - _Requirements: 1.1_
  - [x] 5.7 Visuals je Änderung (Input Lea 20.12.2026): optionales Feld `visual` an `changes` (Playground oder Bild, `media.src` auch je Sprache). Im DB Design System zwei Playgrounds (adaptive Foundation: Farbmodus, Farbkontext, Dichte; Button mit Properties, Whitelabel-Button mit DB-Theme-Tokens, Schrift und Icons Whitelabel) und ein Screenshot der Button-Doku (de/en). Überarbeitet (Input Lea 21.12.2026): Whitelabel-Tokens mit eigenem Marken-Rot statt DB-Theme-Werten, Farbkontext `informational` statt `brand`, ein gemeinsames interaktives Code-Panel als einzige Steuerung (Werte per Popover, Button mit fünf Whitelabel-Icons), Layout Beispiel | Code, und eine Slideshow (`kind: images`) mit Doku-Screenshots zu Farb-Tokens, Button und Templates je Sprache. Tests in `tests/e2e/case-visuals.spec.ts`
    - Stand: Dazu kommt `kind: video` (stumm, hell und dunkel, de und en, Pause-Steuerung, Autoplay und Loop je Video, Input Lea 23.12.2026)
    - _Requirements: 4.3, 7.5, 11.3_

- [x] 6. Skills, CV, About, Kontakt
  - [x] 6.1 `skills.yaml` mit Kompetenzfeldern, Tools nach Kategorie, Synonymen auf Deutsch und Englisch und Belegen; dazu `uncovered`
    - Stand: `uncovered` ist noch leer. Gebraucht wird es erst für den Stellenabgleich (11.3).
    - _Requirements: 5.1, 5.2, 5.5, 5.6_
  - [x] 6.2 `SkillProfile` auf der Startseite (Kurzfassung) und vollständig auf `/cv/`, jeder Skill mit Link zu seinen Belegen
    - Stand: umgesetzt als `src/islands/SkillExplorer.tsx` mit den Kern-Skills und Kern-Tools (`featured`). Ein gewählter Skill zeigt Kontext und Beleg-Link. Der CV zeigt alle Skills.
    - _Requirements: 1.4, 5.3, 5.5_
  - [x] 6.3 `cv.yaml` aus `export-portfolio-alt/content/seiten/lea/` übernehmen und aktualisieren (Design Lead des DB UX Design Systems seit 2022), Route `/[lang]/cv/`
    - _Requirements: 1.3_
  - [x] 6.4 `profile.yaml` mit Hero, About nach Muster und Kontakt (`hallo@lea-perchermeier.de`)
    - Stand: Die Mail-Adresse steht nicht im statischen HTML, ein Skript setzt sie im Browser zusammen (Spamschutz, `src/lib/email.ts`).
    - _Requirements: 1.2, 1.6_

- [ ] 7. Medien und frühere Projekte
  - [ ] 7.1 `scripts/optimize-media.ts`: kopiert nur referenzierte Medien aus dem Archiv, kodiert Videos neu und erzeugt Poster
    - Stand: nicht umgesetzt. Die Medien liegen direkt in `src/assets/work/<slug>/`, Bilder optimiert `astro:assets`. Offen ist, ob das Skript noch gebraucht wird.
    - _Requirements: 3.3, 12.4_
  - [ ] 7.2 `aldi-sued-digital.yaml`, `stihl.yaml` (zusammengefasst aus drei Projekten) und `riese-mueller.yaml` mit Texten aus dem Archiv im neuen Raster und dem Design-System-Anteil hervorgehoben
    - Stand: STIHL ist aufgeteilt in STIHL direct und STIHL career. `stihl-direct.yaml` ist fertig (Design-System- und UI-Teil). `aldi-sued-digital.yaml` ist ein Entwurf mit `[TODO]`-Markern und `hidden: true`. STIHL career und Riese & Müller sind vorerst zurückgestellt und liegen nicht als Datei vor.
    - _Requirements: 3.1, 3.2, 3.3, 3.4_
  - [x] 7.3 Bilder über `<Picture>` mit AVIF/WebP, Videos ohne Autoplay, bei `reduced` nur das Poster
    - Stand: Abweichend davon starten Videos bei Motion-Stufe `full` von selbst, sobald sie zur Hälfte sichtbar sind, und pausieren außerhalb der Ansicht (Input Lea 23.12.2026). Bei `reduced`, `off` und `autoplay: false` bleibt das Poster.
    - _Requirements: 4.5, 9.4_

- [ ] 8. PDF-Fassungen
  - [ ] 8.1 Print-Routen `/[lang]/print/` (Portfolio) und `/[lang]/print-cv/` mit Print-Stylesheet für A4, Seitenumbrüche und sichtbaren Link-URLs
    - Stand: `/[lang]/print-cv/` ist fertig, gesetzt nach Leas A4-Layout in Figma. `/[lang]/print/` ist noch eine Platzhalterseite.
    - _Requirements: 8.1, 8.2, 8.3_
  - [ ] 8.2 `scripts/build-pdf.ts`: rendert mit Playwright/Chromium aus `astro preview` die Dateien `dist/[lang]/portfolio.pdf` und `dist/[lang]/cv.pdf`
    - Stand: nicht umgesetzt. Den CV speichern Besucher*innen bisher über den Druckdialog des Browsers als PDF. Der Vorschlag „CV“ von LeAI führt deshalb auf die CV-Seite statt auf `cv.pdf` (`src/lib/links.ts`).
    - _Requirements: 8.1, 8.3_
  - [ ] 8.3 Download-Links auf jeder Sprachversion
    - Stand: Der CV verlinkt auf `/[lang]/print-cv/`. Für das Portfolio-PDF fehlt der Link.
    - _Requirements: 8.4_
  - [ ]* 8.4 Tests: Die PDFs existieren, sind A4 und enthalten alle Case-Study-Titel
    - _Requirements: 8.1, 8.3_

- [ ] 9. QA
  - [ ] 9.1 axe-Prüfung mit Playwright über alle Seiten × 2 Sprachen × 2 Themes als Teil von `check`
    - Stand: `tests/e2e/a11y-home.spec.ts` prüft Startseite, `/ask/`, `/cv/` und `/print-cv/` in beiden Sprachen und beiden Farbschemata. Case Studies, LeAI-Dialog und 404 prüfen ihre eigenen Specs. Impressum und Datenschutz fehlen noch.
    - _Requirements: 10.1, 10.2_
  - [x] 9.2 E2E-Tests: Sprachwechsel auf dieselbe Route, Weiterleitung von `/`, Theme-Wahl bleibt erhalten, kein horizontales Scrollen bei 320 px
    - Stand: in `tests/e2e/foundation.spec.ts`
    - _Requirements: 7.2, 7.4, 9.3, 9.5_
  - [ ] 9.3 Lighthouse-Skript für den lokalen Build mit Zielwert 95, Ergebnisse in `docs/` festhalten
    - _Requirements: 10.3_
  - [ ] 9.4 Prüfung, dass `dist/` keine Drittanbieter-Ressourcen und keine Cookies enthält
    - Stand: teilweise abgedeckt. `foundation.spec.ts` prüft auf CSP- und Konsolenfehler, der Theme-Test prüft, dass kein Cookie gesetzt wird. Eine eigene Prüfung über `dist/` fehlt.
    - _Requirements: 10.4_

- [ ] 10. Texte und Kennzahlen mit Lea (parallel ab Aufgabe 5)
  - [x] 10.1 Hero, About und Titel der Case Studies nach `docs/leitlinien-portfolio.md` auf Deutsch und Englisch abstimmen
    - Stand: Launch-Texte aus einer gemeinsamen Quelle, Rolle „Design System Specialist“
    - _Requirements: 1.2, 1.6, 4.1_
  - [x] 10.2 Case Study DBDS: Leitentscheidung, Problem, Änderungen, Impact
    - _Requirements: 2.3, 4.2, 4.3_
  - [x] 10.3 Case Studies Kiro und Plugins, jeweils mit KI-Einsatz und eigener Entscheidung
    - Stand: umgesetzt als Kapitel „Working with AI“ des Fokusprojekts (siehe 5.4)
    - _Requirements: 2.4, 2.7_
  - [x] 10.4 Kennzahlen erheben und freigeben: Figma Analytics, Messungen an den internen Plugins, Umfang von Power, KDB und Doku
    - Stand: Alle Kennzahlen in `metrics.yaml` sind freigegeben.
    - _Requirements: 6.1, 6.2, 6.3_
  - [x] 10.5 Medien auswählen, interne Screenshots in `internal-assets.yaml` freigeben
    - _Requirements: 11.2, 11.3_
  - [ ] 10.6 Impressum und Datenschutz mit echten Angaben
    - Stand: Beide Seiten sind in Deutsch und Englisch geschrieben. Im Impressum fehlt noch die Straße (§ 5 DDG), `address.street` in `profile.yaml`. Sie bleibt vorerst draußen (Lea, 28.12.2026).
    - _Requirements: 10.6_

- [ ] 11. LeAI Stufe 2
  - [x] 11.1 Schema für `leai/` und Build von `leai.de.json` und `leai.en.json`; Fragenkatalog zu Leas Themen
    - Stand: anders umgesetzt. Fragen, Varianten und Antworten stehen in einer Datei `src/content/leai.yaml` mit Schema. `LeAI.astro` gibt dem Island nur die Texte der aktuellen Sprache mit, ein JSON-Build ist nicht nötig.
    - _Requirements: 13.7_
  - [x] 11.2 Matcher als reine Funktion: Normalisierung, Stoppwörter, Synonyme, Levenshtein ≤ 1 ab 5 Zeichen, Schwellen für Antwort, „Meintest du“ und „unbekannt“
    - Stand: bereits in Stufe 1 umgesetzt (4.6 bis 4.8, `src/lib/leai/match.ts`)
    - _Requirements: 13.7, 13.11_
  - [ ] 11.3 Stellenabgleich: Erkennung einer eingefügten Anzeige, Abgleich mit `skills` und `uncovered`, Listen „passend“ und „nicht abgedeckt“
    - _Requirements: 13.13, 13.16_
  - [ ] 11.4 Island `LeAI.tsx` (`client:idle`) auf der bestehenden Form, `AnswerCard` mit Folgefragen, „Woher weiß ich das?“, Live-Region
    - Stand: Der Chat-Dialog mit Folgefragen und Live-Region ist fertig (`src/islands/LeAIChat.tsx`). Es fehlt „Woher weiß ich das?“ mit Quelle.
    - _Requirements: 13.5, 13.8, 13.10_
  - [ ] 11.5 „Zeig es mir“: scrollen, Fokus auf die Überschrift, Spotlight, Beenden mit `Esc`, Verhalten nach Motion-Stufe
    - Stand: Links in Antworten schließen den Dialog und springen zum Beleg. Der Spotlight fehlt.
    - _Requirements: 13.9, 13.17_
  - [ ] 11.6 Mappe: Karten nur im Speicher der Seite, `Sheet`, Drucken als PDF über das Print-Stylesheet
    - _Requirements: 13.12, 13.16_
  - [ ] 11.7 Agenten-Fassung: `llms.txt`, `[lang]/profile.json`, Prompt zum Kopieren im Abschnitt Kontakt
    - _Requirements: 13.14_
  - [x] 11.8 Testbank: Alle Varianten als Vitest-Fälle, eingebunden in `check-content.ts`
    - Stand: in `tests/unit/leai.test.ts`, ein eigenes `check-content.ts` gibt es nicht
    - _Requirements: 13.15_
  - [ ]* 11.9 Unit-Tests für Matcher und Stellenabgleich: Tippfehler, gemischte Sprachen, leere Eingabe, sehr lange Eingabe
    - Stand: Der Matcher ist in `tests/unit/leai.test.ts` getestet, der Stellenabgleich fehlt mit 11.3.
    - _Requirements: 13.7, 13.11, 13.13_
  - [ ]* 11.10 E2E- und axe-Tests für LeAI: Tastaturbedienung, Screenreader-Ansagen, Spotlight bei `reduced`
    - Stand: `tests/e2e/leai.spec.ts` prüft den Dialog mit axe. Der Spotlight fehlt mit 11.5.
    - _Requirements: 13.9, 13.17_
  - [ ] 11.11 Nutzungszählung und „Frage an Lea senden“: `src/lib/leai/stats.ts`, Events im Chat, Button bei unbekannten Fragen, CSP, Datenschutzerklärung und Antwort `privacy`, Unit- und E2E-Tests
    - Stand: umgesetzt, der Endpunkt läuft (`leape/leai-stats`). Texte von Lea freigegeben (29.12.2026).
    - _Requirements: 10.4, 13.9, 13.18, 13.19_

- [ ] 12. Veröffentlichung vorbereiten
  - [x] 12.1 `.github/workflows/deploy.yml` mit `npm ci`, `check`, `build` und `actions/deploy-pages`, zunächst nur `workflow_dispatch`
    - Stand: Der Workflow baut mit `withastro/action` und veröffentlicht mit `actions/deploy-pages`, bei jedem Push auf `main` und per Hand. `check` läuft in CI nicht mit.
    - _Requirements: 12.2_
  - [x] 12.2 Entfällt: Lesezugriff auf das private Design System in CI dokumentieren (Deploy Key oder Token als Secret); das Secret richtet Lea ein
    - Stand: `leape/design-system` ist öffentlich.
    - _Requirements: 12.2_
  - [ ] 12.3 Checkliste für den Go-live in `docs/`: Repo public, `PUBLIC_INDEXING=true`, `public/CNAME`, DNS, Trigger `push` aktivieren
    - Stand: Repo öffentlich, DNS bei Hetzner, Custom Domain, HTTPS und Trigger `push` sind erledigt und im README unter „Deployment“ beschrieben. Mit einem Actions-Deployment braucht es kein `public/CNAME`. Die `AAAA`-Einträge der Domain sind gesetzt. Die Seite bleibt bewusst ohne `PUBLIC_INDEXING=true` und damit auf `noindex` (Lea, 28.12.2026). Offen: die Straße im Impressum (10.6).
    - _Requirements: 11.4, 12.2, 12.3_
