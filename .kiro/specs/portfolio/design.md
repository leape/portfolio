# Design Document

## Overview

Das Portfolio ist eine statische Astro-Site mit zwei Sprachversionen. Alle Inhalte stammen aus einer einzigen strukturierten Quelle, der Wissensbasis. Aus ihr entstehen:
- die Seiten
- die PDF-Fassungen
- LeAI (Stufe 1 und 2)
- die Agenten-Fassung (Stufe 2)

Gestaltet wird mit `@leape/design-system`. React kommt nur dort zum Einsatz, wo Interaktion nötig ist.

Grundlage sind `requirements.md` sowie `docs/leitlinien-portfolio.md`, `docs/research-kreative-chatbots.md` und Leas Notizen zu ihren Rollen und Beiträgen im DB UX Design System (nur lokal, nicht im Repo).

### Leitentscheidungen

| Entscheidung | Begründung | Alternative, verworfen |
|---|---|---|
| Astro, statisch, React nur als Island | Kein JavaScript für Inhalte (Req 1.7). React-Komponenten des Design Systems werden zur Build-Zeit als HTML gerendert. Passt zu GitHub Pages. | Next.js: Für eine rein statische Site bringt es mehr Runtime mit als nötig |
| Inhalte als strukturierte Daten (YAML) mit `de`- und `en`-Feldern | Das Raster der Case Studies (Req 4) und die Zweisprachigkeit (Req 7.5) lassen sich per Schema erzwingen. Es entspricht der KDB-Konvention. Persona und Agenten-Fassung lesen dieselben Daten. | MDX pro Sprache: Das Raster wäre nicht prüfbar, und Inhalte könnten zwischen den Sprachen auseinanderlaufen. |
| PDF aus Print-Routen mit Playwright | Eine Quelle für Site und PDF (Req 8.2). Links bleiben anklickbar, keine zusätzliche Bibliothek. | Eigenes PDF-Layout mit einer Bibliothek: zweite Pflegestelle |
| LeAI regelbasiert mit eigenem Matcher | Erfindet nichts, braucht keine Drittanbieter, ist testbar (Req 13.6, 13.15) | LLM im Browser oder per API (siehe Research) |
| Mappe als PDF per `window.print()` mit eigenem Print-Stylesheet | Keine Abhängigkeit, CSP-konform, die Browser-Druckfunktion speichert als PDF | PDF-Bibliothek im Browser: groß und braucht eine eigene Layout-Logik |

## Architecture

```mermaid
flowchart LR
  KB[(src/content<br/>Wissensbasis YAML)] --> Schema[Zod-Schemas<br/>+ Inhaltsprüfungen]
  Schema --> Pages[Astro-Seiten<br/>/de/ /en/]
  Schema --> Print[Print-Routen<br/>/de/print/ /en/print/]
  Schema --> KBJSON[leai.de.json / leai.en.json]
  Schema --> Agent[llms.txt + profile.json]
  DS[[@leape/design-system]] --> Pages
  DS --> Print
  Pages --> Dist[(dist/)]
  Print --> PW[Playwright page.pdf] --> PDF[(dist/de/portfolio.pdf<br/>dist/en/portfolio.pdf)]
  KBJSON --> LeAI[LeAI-Island<br/>Stufe 2]
  Dist --> QA[axe · Lighthouse · Link- und Inhaltsprüfung]
  QA --> Pages2[GitHub Pages]
```

### Build-Ablauf

1. `astro check` und die Prüfungen der Inhaltsschemas laufen (Abschnitt „Inhaltsprüfungen“).
2. `astro build` erzeugt `dist/`.
3. Das Skript `scripts/build-pdf.ts` startet `astro preview`, rendert `/de/print/` und `/en/print/` mit Chromium als A4 und legt die PDFs in `dist/` ab.
4. Den CSP-Meta-Tag erzeugt Astro selbst (`security.csp`, stabil seit Astro 6). Astro hasht seine gebündelten Skripte und Styles. `is:inline`-Skripte hasht es nicht. Deshalb stehen sie als Strings in `src/scripts/inline.ts`, `astro.config.ts` hasht genau diese Strings, und die Seiten rendern sie mit `set:html`. Ein eigenes `scripts/csp.ts` ist nicht nötig. Entschieden in Aufgabe 1.5.
5. `test:e2e` prüft mit Playwright und axe alle Seiten in beiden Sprachen und beiden Farbschemata.

Befehle (Req 12.1):
- `npm run dev`
- `npm run build`: Schritte 1 bis 4
- `npm run check`: Build plus Schritt 5 plus Unit-Tests

## Repo-Struktur

```
portfolio/
  .kiro/specs/portfolio/       Spec
  docs/                        Arbeitsdokumente (nicht ausgeliefert)
  export-portfolio-alt/        Archiv (nicht ausgeliefert, Req 12.4)
  src/
    content/
      profile.yaml             Name, Rolle, Hero, About, Kontakt, Ziel-Rolle
      projects/<slug>.yaml     Case Studies (Fokus, Haupt, früher)
      skills.yaml              Kompetenzfelder, Tools, Synonyme, Belege
      metrics.yaml             Kennzahlen mit Quelle, Stand, Freigabe
      cv.yaml                  Stationen, Ausbildung
      leai/                    Fragen, Varianten, Antworten (Stufe 2)
    lib/content/               schema.ts (Zod), checks.ts, load.ts
    integrations/              content-checks.ts
    assets/work/<slug>/        nur verwendete Medien
    components/                portfolio-spezifische Astro-/React-Komponenten
    islands/                   interaktive React-Teile (Prompt, LeAI)
    layouts/
    pages/
      index.astro              Sprachweiterleitung
      [lang]/index.astro       Startseite
      [lang]/work/[slug].astro Case Study
      [lang]/cv.astro          Lebenslauf
      [lang]/ask.astro         Antwortseite ohne JavaScript (Stufe 1)
      [lang]/print.astro       Quelle der PDF-Fassung
      [lang]/imprint.astro, [lang]/privacy.astro
      llms.txt.ts, [lang]/profile.json.ts   (Stufe 2)
    styles/site.css            Layout und Produkt-CSS nach dem Design System
  scripts/                     build-pdf.ts, csp.ts, check-content.ts, optimize-media.ts
  tests/                       unit/ (LeAI-Matcher, Inhalte), e2e/ (axe, Navigation, PDF)
  internal-assets.yaml         Freigabeliste für interne Inhalte (Req 11.3)
```

## Content Model

Die Felder sind in Zod-Schemas in `src/lib/content/schema.ts` festgelegt. Statt Astro-Collections liest `load.ts` die YAML-Dateien direkt, damit Seiten, Prüfungen und Tests exakt dieselben Daten und Schemas nutzen. Zeiträume (`period`) sind ebenfalls `I18n`, z. B. „2022–heute“ und „2022–present“. Ein Text ist immer ein Objekt `{ de, en }` (Typ `I18n`). Fehlt eine der beiden Sprachen, schlägt der Build fehl (Req 7.5).

### `projects/<slug>.yaml`

```yaml
slug: db-ux-design-system
tier: focus            # focus | main | earlier
order: 1
title: { de: "...", en: "..." }        # nutzenorientiert (Req 4.1)
oneLiner: { de, en }
summary:                                # Req 4.2: Projekt, Rolle und Aufgabe
  text: { de, en }
  metrics: [<metric-id>]                # bis zu 3; Pflicht bei KI-Einsatz, sonst optional
facts:                                  # Steckbrief
  project: { de, en }
  kind: { de, en }
  role: { de, en }                      # z. B. „Design Lead des DB UX Design Systems“
  period: "2022–heute"
  team: { de, en }
  links: [{ label: I18n, href }]
supports: { de, en }                    # Pflicht bei tier=main (Req 2.2)
problem: { business: I18n, user: I18n }
changes:                                # 1–3 (Req 4.3)
  - what: I18n
    decision: I18n
    constraint: I18n
    aiUse: I18n?                        # Pflicht, wenn KI eingesetzt (Req 2.7)
    ownWork: true|false                 # vollständig eigene Arbeit (Req 2.4)
    visual:                             # optional (Input Lea 20.12.2026)
      { kind: playground, id: adaptive-foundation|button-props, caption: I18n }
      | { kind: image, src, alt: I18n, caption: I18n, internal: false }
      | { kind: images, images: [{ src, alt: I18n, caption: I18n, internal: false }] (2–6), caption: I18n? }   # Slideshow (Input Lea 21.12.2026)
takeaways:                              # Req 4.3: 3–4 Punkte
  - thesis: I18n
    impact: I18n
    metrics: [<metric-id>]              # optional, bis zu 2
changesTitle: I18n?                     # eigene Überschrift der Umsetzung
skills: [<skill-id>]
media: [{ src, alt: I18n, caption: I18n, internal: false }]   # src: string | { de, en }, relativ zu src/assets/work/<slug>/
```

Die DB-UX-Playgrounds nutzen `DBButton` aus `@db-ux/react-core-components` und Tokens, die auf `.db-playground` begrenzt sind (`src/styles/db-ux/tokens.generated.css`, siehe `licenses/DB-UX-NOTICE.md`). Die Tokens sind das Whitelabel-Theme von `@db-ux/core-foundations` mit eigenem Marken-Rot (`#dc0a1e`), keine Werte des DB Themes. Einzige Steuerung ist das gemeinsame Code-Panel (`src/islands/playground/CodePanel.tsx`): dunkler Codeblock wie in der DB-UX-Doku, Attributwerte öffnen ein Listbox-Popover mit den anderen Werten (Input Lea 21.12.2026). `kind: images` zeigt `Slideshow.astro`: ohne JavaScript alle Bilder untereinander, mit JavaScript ein Bild mit Zurück/Weiter, ohne Autoplay.

### `skills.yaml`

```yaml
fields:                                 # Kompetenzfelder (Req 5.1)
  - id: design-systems
    label: I18n
    skills:
      - id: design-system-architecture
        label: I18n
        synonyms: { de: [...], en: [...] }    # für den Stellenabgleich (Req 5.6)
        evidence: [<project-slug>#<anchor>]   # mind. ein Beleg (Req 5.5)
tools:                                  # nach Kategorie (Req 5.2)
  - category: design | code | ai-agents | collaboration | planning
    items: [{ id, label, evidence }]
uncovered:                              # gängige Begriffe aus Stellenanzeigen, die Lea nicht abdeckt
  - { id, label: I18n, synonyms }       # damit der Abgleich Lücken ehrlich zeigt (Req 13.13)
```

### `metrics.yaml`

```yaml
- id: ds-products
  value: "50+"
  label: I18n
  source: I18n          # z. B. „Figma Library Analytics“
  asOf: "2026-12"
  estimate: false       # true → wird gekennzeichnet (Req 6.2)
  approved: false       # nur true wird ausgegeben (Req 6.3)
```

Eine Kennzahl ohne Freigabe (`approved: false`) erscheint im Entwicklungsmodus mit dem Hinweis „nicht freigegeben“. Im Produktions-Build schlägt der Build fehl, wenn sie verwendet wird.

### `leai/` (Stufe 2)

```yaml
- id: kiro-power
  topic: engineering
  question: I18n                        # Label des Vorschlags
  variants: { de: [...], en: [...] }    # Formulierungen, die auch als Tests dienen (Req 13.15)
  answer: I18n                          # höchstens drei Sätze
  evidence: <project-slug>#<anchor>
  source: I18n                          # für „Woher weiß ich das?“
  followUps: [<id>, ...]                # höchstens drei
```

## Seiten und Komponenten

### Startseite `/[lang]/` (Req 1)

Abschnitte von oben nach unten:
1. Navigation
2. Prompt-Bereich
3. Fokusprojekt
4. Hauptprojekte
5. Kurzfassung der Skills
6. About
7. Frühere Projekte
8. Kontakt

Jeder Abschnitt hat einen Anker (`#work`, `#skills`, `#about`, `#contact`). Die Navigation verlinkt auf diese Anker und auf `/cv/`.

**Prompt-Bereich, Stufe 1**
- Der Bereich ist ein `<form action="/[lang]/ask/" method="get">` mit einem Eingabefeld (`Input` aus dem Design System) und vier Vorschlägen als echte Links (`Button` mit `asChild` auf `<a>`; `Pill` ist ein Toggle und passt hier nicht):
  - DBDS → `/work/db-ux-design-system/`
  - Skills → `#skills`
  - Rolle → `/#about` (Stellenabgleich erst, wenn er gebaut ist)
  - CV → `/[lang]/cv.pdf`
- Ohne JavaScript führt das Absenden zu `/ask/`. Diese statische Seite sagt ehrlich, dass bisher nur die Vorschläge beantwortet werden, und zeigt die Vorschläge und die Navigation (Req 13.3).
- Der Hinweis „LeAI ist meine digitale Persona, die Antworten habe ich vorbereitet“ steht dauerhaft sichtbar am Feld (Req 13.4).

**Stufe 2**
- Dieselbe Form wird als React-Island `islands/LeAI.tsx` mit `client:idle` hydratisiert.
- Antworten erscheinen unter dem Feld in einer Live-Region (`aria-live="polite"`).

### Case Study `/[lang]/work/[slug]/` (Req 4)

Komponenten, alle portfolio-spezifisch:
- `CaseTitle`: Titel und Überblick (Projekt, Rolle, Kennzahlen)
- `FactSheet`: Steckbrief als `<dl>`
- `ProblemBlock`
- `ChangeList`: Änderungen mit Entscheidung und Constraint. Eigene Arbeit (`ownWork`) bekommt ein Badge „vollständig eigene Arbeit“, KI-Einsatz einen eigenen Absatz.
- `ImpactBlock`
- `Contribution`
- `SkillChips`: verlinkt auf `/#skills`
- `Media`

### Lebenslauf `/[lang]/cv/` und PDF

- Die Daten kommen aus `cv.yaml`.
- Es entstehen zwei PDFs pro Sprache:
  - `portfolio.pdf` (Req 8.1) mit Positionierung, Skills, Kurzfassungen der Case Studies, Lebenslauf und Kontakt
  - `cv.pdf` für den Vorschlag „Lebenslauf als PDF“
- Beide werden aus Print-Routen gerendert.

### Komponenten aus dem Design System

**Bereits vorhanden und genutzt:** Button, IconButton, Card, Pill, Input, Textarea, Label, Dialog oder Sheet (Mappe), SegmentedControl (Theme-Wahl), Toast (Bestätigung „In Mappe gelegt“), VisuallyHidden, Icon.

**Neu im Design System** (Req 9.2), weil auch andere Apps sie brauchen können:

| Baustein | Grund |
|---|---|
| Display-Stufen für Typografie | Das Design System hat die Stufen `--ds-text-xs` bis `--ds-text-3xl` (2rem). Für Hero und Case-Study-Titel fehlen größere Stufen. |
| Layout-Tokens (Container-Breiten, Abschnittsabstände) | Zeilenlänge und Rhythmus über alle Seiten |
| `Metric` (Wert, Label, Quelle, Kennzeichnung „geschätzt“) | Für Kennzahlen, wiederverwendbar |
| `Badge` | Für „vollständig eigene Arbeit“ und „Beta“ |

**Neu im Portfolio-Repo:** `SiteNav`, `LanguageSwitch`, `ThemeSwitch`, `PromptArea`, `ProjectCard`, die Bausteine der Case Study, `SkillProfile` und `AnswerCard` (Stufe 2).

Ablauf bei Änderungen am Design System: Die Änderung entsteht im Repo `design-system` und wird als neues Tag veröffentlicht, zum Beispiel `v0.2.0`. Danach hebt das Portfolio die Version an.

## Zweisprachigkeit (Req 7)

- Astro `i18n` mit `locales: ['de', 'en']`, `prefixDefaultLocale: true`.
- Jede Seite setzt `<html lang>`, `hreflang` für beide Sprachen und `x-default` auf `/en/`.
- `/index.html` enthält ein kleines Inline-Skript. Es liest `navigator.languages` und leitet auf `/de/` oder `/en/` weiter. Ohne JavaScript bleibt eine Auswahlseite mit zwei Links, der Fallback ist `/en/`. Es werden keine Cookies gesetzt.
- `LanguageSwitch` verlinkt auf dieselbe Route in der anderen Sprache. Weil die Slugs in beiden Sprachen gleich sind, ist kein Mapping nötig.

## Farbschema und Motion (Req 9.3, 9.4)

- Ohne Einstellung folgt die Site `prefers-color-scheme`. So verhält sich das Design System von sich aus.
- `ThemeSwitch` setzt `data-theme` auf `<html>` und speichert die Wahl in `localStorage`. Ein Inline-Skript im `<head>` setzt sie vor dem ersten Paint.
- Motion übernimmt die Stufen des Design Systems (`data-motion`, `useMotionLevel`). Der Spotlight von LeAI springt bei `reduced` oder `off` ohne Animation.

## LeAI, Stufe 2 (Req 13.5–13.18)

### Matcher

Umgesetzt in `src/lib/leai/match.ts` und bereits in Stufe 1 aktiv (Input Lea 20.12.2026). Eine exakte Übereinstimmung mit Frage oder Variante schlägt jede Token-Überlappung. Vertauschte Nachbarbuchstaben zählen als ein Tippfehler. Während der Eingabe darf das letzte Wort ein Präfix sein.


1. **Normalisieren:** Kleinschreibung, Umlaute vereinheitlichen (ä→ae), Satzzeichen entfernen, Stoppwörter pro Sprache entfernen.
2. **Kandidaten bewerten:** Für jeden Eintrag wird der Token-Überlapp mit `question` und `variants` berechnet. Skill-Synonyme werden aufgelöst. Ein Token gilt als Treffer, wenn der Levenshtein-Abstand höchstens 1 beträgt, bei Tokens ab 5 Zeichen. Reine Tippfehler-Treffer tragen eine Antwort nur, wenn sie die ganze Frage abdecken: „Magst du Pizza?“ ist nicht „Wie sagst du nein?“ (Lea, 29.12.2026).
3. **Entscheiden:**
   - Liegt der beste Wert über der Schwelle und klar vor dem zweitbesten, kommt eine Antwortkarte.
   - Liegt er nahe am zweitbesten, kommen bis zu drei „Meintest du …“-Vorschläge.
   - Liegt er unter der Schwelle, sagt LeAI ehrlich, dass sie die Frage nicht kennt, und zeigt Themen und den Kontakt (Req 13.11).
4. **Seitensuche:** Passt keine vorbereitete Antwort, durchsucht LeAI die Inhalte der Site. Ein Dokument braucht mindestens ein Wort der Frage selbst, ein Tippfehler allein reicht nicht („Wetter“ ist nicht „weiter“). Ein Fragewort, das nirgends auf der Site vorkommt, zählt doppelt.
5. **Negativ-Testbank:** Fachfremde Fragen in `tests/unit/leai.test.ts` müssen „unbekannt“ ergeben, ohne Antwort und ohne Suchtreffer. Neue Fehltreffer aus der Nutzungszählung kommen dorthin.
6. **Stellenanzeige erkennen:** Eingaben mit mehr als 200 Zeichen oder Mustern wie „Anforderungen/Requirements“ werden als Stellenanzeige behandelt (Req 13.13).
   - Der Text wird gegen `skills.synonyms` und `uncovered.synonyms` abgeglichen.
   - Das Ergebnis zeigt zwei Listen: passend, mit Beleg-Links, und nicht abgedeckt.
   - Es werden keine Prozentwerte angegeben, um keine Scheingenauigkeit zu erzeugen.

Die Wissensbasis wird pro Sprache als JSON gebaut (`leai.de.json`). Das Island lädt nur die Datei der aktuellen Sprache.

### Interaktion

- **AnswerCard:** Text mit höchstens drei Sätzen, dazu „Zeig es mir“, „In die Mappe“, „Woher weiß ich das?“ (aufklappbar mit Quelle) und Folgefragen.
- **„Zeig es mir“:** `scrollIntoView` zum Beleg, danach Fokus auf dessen Überschrift (`tabindex="-1"`). Für 2 s wird die Klasse `is-spotlight` gesetzt, die die Umgebung abdunkelt. Mit `Esc` oder einem Klick endet der Spotlight.
- **Mappe:**
  - Die Karten liegen nur im Speicher der Seite. Es gibt keine Speicherung, nach einem Neuladen ist die Mappe leer (Req 13.16).
  - Ein `Sheet` zeigt die Karten. „Als PDF speichern“ rendert sie in einen Print-Container und ruft `window.print()` auf.
  - Das Print-Stylesheet blendet dabei alles außer der Mappe aus.
- **Agenten-Fassung (Req 13.14):**
  - `llms.txt` nach llmstxt.org und `profile.json`, beides zur Build-Zeit aus der Wissensbasis erzeugt
  - Dazu ein Prompt zum Kopieren im Bereich Kontakt

### Nutzungszählung (Req 13.18, 13.19)

- **Zweck:** Lea sieht, was gefragt wird und welche Antworten fehlen (Input Lea 29.12.2026).
- **Endpunkt:** `https://stats.lea-perchermeier.de/collect.php` auf Leas Webspace bei all-inkl, Code im privaten Repo `leape/leai-stats`. Kein Drittanbieter-Dienst, Vertrag zur Auftragsverarbeitung ist geschlossen, Zugriffslogs sind vollständig anonymisiert und werden 14 Tage aufbewahrt.
- **Client:** `src/lib/leai/stats.ts`. `fetch` mit `Content-Type: text/plain` (CORS ohne Preflight), `credentials: 'omit'`, `keepalive`. Die CSP erlaubt den Endpunkt in `connect-src`.
- **Zählung:** Pro Frage ein Event `{ kind, id?, lang, via }`. `kind` ist `answer`, `choices`, `search` oder `unknown`; `via` ist `typed`, `entry`, `suggestion`, `choice` oder `topic`. Kein Fragetext. Gezählt wird nur auf `lea-perchermeier.de` und `www.`, nicht lokal, in Previews oder Tests. Fehler bleiben still.
- **Frage senden:** Nur bei `unknown` zeigt die Antwort „Frage an Lea senden“ mit einem Hinweis, was gesendet wird. Erst der Klick überträgt den Fragetext (höchstens 500 Zeichen). Danach steht eine Bestätigung an der Stelle des Buttons und der Fokus geht ins Eingabefeld; bei einem Fehler bleibt der Button für einen neuen Versuch.
- **Server:** speichert nur Tageszähler und eingeschickte Fragen mit Sprache und Tag, keine IP, keinen User-Agent. Grenzen gelten global pro Stunde. Fragen werden nach 183 Tagen gelöscht. Auswertung unter `/admin/` mit Passwort.
- **Texte:** Datenschutzerklärung Abschnitt 5 und LeAIs Antwort `privacy` beschreiben das und werden mit jeder Änderung angepasst.

### Visual

Das Visual ist noch offen. Vorgesehen ist ein Slot im `PromptArea`. Es ist dekorativ (`aria-hidden`) und folgt den Motion-Stufen.

## Medien (Req 3.3, 12.4)

- `scripts/optimize-media.ts` kopiert nur die Medien, die in Projekt-YAMLs referenziert sind, aus `export-portfolio-alt/assets/` nach `src/assets/work/`.
- Bilder laufen über `astro:assets` (`<Picture>`, AVIF/WebP, responsive Breiten).
- Videos werden als H.264-MP4 neu kodiert und bekommen ein Poster. Sie spielen nicht automatisch, und bei `reduced` erscheint nur das Poster.
- Der Ordner `export-portfolio-alt/` liegt außerhalb von `src/` und `public/` und wird deshalb nicht ausgeliefert.

## Sicherheit und Datenschutz (Req 10, 11)

**CSP als Meta-Tag:**
`default-src 'self'; script-src 'self' <hashes>; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self' https://stats.lea-perchermeier.de; object-src 'none'; base-uri 'self'; form-action 'self'`

Umgesetzt ist `style-src 'self' <hashes>` zusammen mit `style-src-attr 'unsafe-inline'`. Inline-Style-Attribute sind damit erlaubt, `<style>`-Elemente brauchen dagegen einen Hash. Nötig ist das, weil das Design System `--ds-tone` und Radix Positionswerte als `style`-Attribut setzen. Das lässt sich später auf `'unsafe-hashes'` einschränken. Die Direktive `frame-ancestors` lässt sich per Meta-Tag nicht setzen, das ist eine bekannte Grenze von GitHub Pages.

**Weitere Regeln:**
- Es gibt keine externen Ressourcen. Das Design System nutzt Systemschriften, also wird keine Schrift geladen.
- `noindex` wird über die Umgebungsvariable `PUBLIC_INDEXING` gesteuert. Standard ist `false`, und erst bei der Veröffentlichung wird sie auf `true` gesetzt (Req 11.4).

**Inhaltsprüfungen** (`src/lib/content/checks.ts`, ausgeführt von der Astro-Integration `src/integrations/content-checks.ts` vor jedem Build und beim Start von `dev`). Im Release-Build (`PUBLIC_INDEXING=true`) sind nicht freigegebene Kennzahlen, interne Medien ohne Freigabe und `[TODO]`-Platzhalter Fehler, sonst Warnungen. Inhalte werden mit `node:fs` und `yaml` gelesen und mit denselben Zod-Schemas geprüft wie in den Unit-Tests (`src/lib/content/schema.ts`, `load.ts`):

| Prüfung | Requirement |
|---|---|
| Beide Sprachen in jedem `I18n`-Feld | 7.5 |
| Genau 1 Überblick mit bis zu 3 Kennzahlen, 1–3 Änderungen, 1 Impact je Case Study; Kennzahl Pflicht bei Projekten mit KI-Einsatz (Skill `ai-workflows`) | 4.2, 4.3 |
| Höchstens etwa 400 Wörter Fließtext je Case Study und Sprache (nur Warnungen: ab 380, deutlicher ab 450) | 4.4 |
| „Mein Anteil“ je Änderung ohne `ownWork`, „Was ich gelernt habe“ je Case Study (Release: Fehler) | 4.3 |
| Buzzwords und Superlative (Warnung in jedem Modus) | Leitlinien |
| `supports` gesetzt bei `tier: main` | 2.2 |
| `aiUse` gesetzt, wenn ein Projekt den Skill `ai-workflows` trägt | 2.7 |
| Jeder Skill hat mindestens einen gültigen Beleg-Anker | 5.5 |
| Verwendete Kennzahlen sind freigegeben und haben Quelle und Stand | 6 |
| Keine verbotenen Hosts in Links (GitLab, SharePoint, Teams, Intranet, interne DB-Domains, Figma-Dateilinks außer Community) | 11.1 |
| Jedes Medium mit `internal: true` steht in `internal-assets.yaml` mit Freigabe | 11.3 |
| Jede LeAI-Variante führt zur erwarteten Antwort | 13.15 |

## Veröffentlichung (Req 12)

- `.github/workflows/deploy.yml` nutzt `actions/deploy-pages`. Der Workflow startet zunächst nur per `workflow_dispatch` und wird erst nach Leas Freigabe auf `push` nach `main` umgestellt (Req 12.2).
- **Privates Design-System-Paket in CI:** Die Installation über `github:leape/design-system#vX` braucht Lesezugriff. Dafür kommt ein Deploy Key oder ein fein granularer Token mit Leserecht nur auf `design-system` als Secret dazu. Ob das Design System bei der Veröffentlichung öffentlich wird, entscheidet Lea später.
- **Custom Domain:** `public/CNAME` mit `lea-perchermeier.de`, sobald die Domain-Frage geklärt ist (Req 12.3).

## Testing

| Ebene | Werkzeug | Inhalt |
|---|---|---|
| Schema und Inhalt | Zod, `check-content.ts` | Tabelle oben |
| Unit | Vitest | Matcher von LeAI: Normalisierung, Tippfehler, Schwellen, Stellenabgleich, alle Varianten |
| E2E | Playwright | Navigation, Sprachwechsel auf dieselbe Route, Weiterleitung von `/`, Vorschläge ohne JavaScript, Theme-Wahl bleibt erhalten, Mappe drucken (Stufe 2) |
| Barrierefreiheit | `@axe-core/playwright` | Alle Seiten × 2 Sprachen × 2 Themes, Build schlägt bei Verstößen fehl (Req 10.2) |
| Performance | Lighthouse CLI, lokal | Mindestens 95 in allen vier Kategorien (Req 10.3), als Skript, nicht als CI-Gate |
| PDF | Playwright | PDFs existieren, sind A4, enthalten alle Case-Study-Titel und Links |
| Layout | Playwright | Kein horizontales Scrollen bei 320 px (Req 9.5) |

## Umsetzungsreihenfolge (Vorschlag für tasks.md)

1. Gerüst: Astro, Design-System-Paket, Layout, Navigation, i18n, Theme, CSP, `noindex`
2. Design System: Typo- und Layout-Tokens, `Metric`, `Badge`, als neues Tag
3. Content-Schemas und Inhaltsprüfungen
4. Startseite mit Prompt-Bereich (Stufe 1) und `/ask/`
5. Case-Study-Template und Fokusprojekt DBDS mit Platzhaltertexten
6. Skills, CV, About, Kontakt, Impressum, Datenschutz
7. Medien-Pipeline und frühere Projekte
8. PDF-Fassungen
9. QA: axe, Lighthouse, E2E
10. Texte der Case Studies mit Lea (parallel ab Schritt 5)
11. LeAI, Stufe 2
12. Deploy-Workflow, noch nicht aktiv

## Offene Punkte

1. **CV-PDF:** Separate `cv.pdf` zusätzlich zu `portfolio.pdf`? Angenommen ist Ja, denn das kostet kaum Aufwand und erfüllt den Vorschlag „Lebenslauf als PDF“.
2. **Breite der Typo-Skala:** Wird sie im Design System festgelegt? Schritt 2 setzt einen Vorschlag zur Abstimmung.
3. **Visual von LeAI:** Steht noch aus, ein Slot ist vorgesehen.
