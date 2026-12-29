# Requirements Document

## Introduction

Das Portfolio ist eine statische Website von Lea Perchermeier, die auch als PDF verschickt werden kann. Es positioniert Lea als **Design Engineer mit Spezialisierung auf Design Systems**. Zielgruppe sind Recruiter*innen und HR-Manager*innen in Unternehmen, weniger Agenturen.

Im Mittelpunkt stehen das DB UX Design System und Leas Engineering-Arbeit für das Team: die Kiro-Power, die Wissensdatenbank (KDB), Projektmanagement mit Kiro und Figma-Plugins. Frühere UX/UI-Projekte erscheinen kompakt, mit Fokus auf ihren Design-System-Anteil.

Die Seite liegt im Repo `leape/portfolio` und wird auf GitHub Pages veröffentlicht. Bis zur Veröffentlichung bleibt das Repo privat und wird nur lokal entwickelt. Die Domain `lea-perchermeier.de` zeigt später auf die GitHub Page. Gestaltet wird die Seite mit Leas eigenem Design System `leape/design-system`.

Die Startseite ist aufgebaut wie ein LLM-Chat: eine Intro-Zeile, darunter ein Eingabefeld mit Vorschlägen. Darunter folgt eine normal scrollbare Seite. Eine Standard-Navigation führt zu allen Inhalten. Die Persona antwortet als Lea und arbeitet mit der Seite: Sie verweist auf Belege und hebt sie hervor. Sie wird in zwei Stufen gebaut (Requirement 13). Zusammen mit dem Skill-Profil bildet sie den USP des Portfolios.

Einzige Zielrolle ist „Design Engineer in Design Systems“, nicht zwingend als Lead. Das Fokusprojekt ist das DB UX Design System, alle anderen Projekte stützen es.

Grundlagen:
- Leas Notizen zu ihren Rollen und Beiträgen im DB UX Design System (nur lokal, nicht im Repo)
- `docs/leitlinien-portfolio.md` mit Leitlinien, Kennzahlen-Plan und Textentwürfen
- `docs/research-kreative-chatbots.md` mit dem Konzept der Persona
- `export-portfolio-alt/` mit Texten und Medien des alten Portfolios lea-perchermeier.de

### Leitprinzipien

1. Eine Stärke: Alle gezeigten Projekte zahlen auf „Design Engineer in Design Systems“ ein.
2. Übersicht statt Roman: Die wichtigsten Infos sind in Sekunden erfassbar, Kompetenzen stehen vor Details.
3. Nutzen statt Bezeichnung: Hero und Titel nennen, was Leas Arbeit bewirkt.
4. Entscheidungen zeigen: Problem, Entscheidung mit Constraint, Ergebnis mit Zahl.
5. KI hilft, Lea entscheidet: Sie orchestriert die Werkzeuge und wendet sie nicht nur an.
6. Belegt statt behauptet: Rolle, eigener Anteil und Kennzahlen sind konkret und mit Quelle versehen.
7. Die Seite ist selbst ein Beleg: minimalistisch, gebaut mit eigenem Design System, barrierefrei, schnell und ohne Tracking.
8. Öffentliche Quellen zuerst. Interne Figma-Screenshots ergänzen nur.
9. Eine Quelle für Website, PDF, Persona und Agenten.

## Glossary

- **Site**: Die statische Portfolio-Website
- **Besucher*in**: Eine Person, die die Site oder das PDF ansieht, typischerweise Recruiter*in oder HR
- **Case Study**: Projektseite mit festem, kurzem Raster (siehe Requirement 4)
- **Hauptprojekt**: Case Study aus Leas Arbeit am DB UX Design System und den zugehörigen Engineering-Themen
- **Früheres Projekt**: UX/UI-Projekt vor der DB (ALDI SÜD Digital, STIHL, Riese & Müller)
- **Kennzahl**: Zahl mit Beschriftung und Quellenangabe, z. B. „50+ Produkte“
- **Skill-Profil**: Seitenbereich mit Kompetenzen und Toolset
- **Design-System-Paket**: `@leape/design-system`, eingebunden über ein festes Release-Tag
- **Sprachversion**: Deutsche oder englische Fassung einer Seite
- **PDF-Fassung**: Aus der Site erzeugtes PDF pro Sprache
- **Archiv**: Der Export des alten Portfolios unter `export-portfolio-alt/`
- **Interner Inhalt**: Material, das nicht öffentlich ist, z. B. Screenshots aus internen Figma-Dateien oder interne Links
- **Fokusprojekt**: Die Case Study zum DB UX Design System
- **Prompt-Bereich**: Intro-Zeile, Eingabefeld und Vorschläge oben auf der Startseite
- **Vorschlag**: Antippbare, vorformulierte Frage im Prompt-Bereich oder unter einer Antwort
- **Persona**: Leas digitale Persona; antwortet in der ersten Person aus der Wissensbasis. Sie heißt LeAI.
- **Wissensbasis**: Strukturierte Inhalte (Fragen, Varianten, Antworten, Belege, Skills, Synonyme), aus denen Site, PDF, Persona und Agenten-Fassung entstehen
- **Beleg**: Abschnitt der Site, auf den eine Antwort verweist, z. B. eine Case Study, eine Kennzahl oder ein Skill
- **Antwortkarte**: Antwort der Persona, aufgebaut aus Komponenten des Design-System-Pakets
- **Mappe**: Sammlung von Antwortkarten, die Besucher*innen anlegen und als PDF herunterladen können
- **Stellenabgleich**: Lokaler Abgleich einer eingefügten Stellenanzeige mit dem Skill-Profil
- **Agenten-Fassung**: `llms.txt` und eine maschinenlesbare Fassung des Profils für KI-Assistenten

## Requirements

### Requirement 1: Startseite im Chat-Stil

**User Story:** Als Recruiter*in möchte ich auf den ersten Blick sehen, welchen Nutzen Lea bringt, und dann wählen, ob ich frage oder scrolle.

#### Acceptance Criteria

1. THE Site SHALL auf jeder Seite eine schwebende, dauerhaft sichtbare Navigation anzeigen (ab 48rem vertikal links, darunter als Leiste unten), auch über dem Projekt-Overlay, in dieser Reihenfolge: Logo, Sprungmarken der Startseite (Projekte, Skills, Über mich, Kontakt), LeAI, ein Icon für Sprache und Farbschema, das sich bei Hover, Fokus oder Tippen zu einem Panel erweitert; die Navigation SHALL keine Seiten mit Sprungmarken mischen, der Lebenslauf SHALL über Über mich, den Footer und LeAI erreichbar sein
2. THE Site SHALL im ersten sichtbaren Bereich der Startseite den Prompt-Bereich anzeigen: Name, Rolle „Design Engineer · Design Systems“, eine Intro-Zeile mit Leas konkretem Nutzen (höchstens zwei Sätze), ein Eingabefeld und bis zu vier Vorschläge
3. THE Site SHALL im Prompt-Bereich mindestens diese Vorschläge anbieten, die eine Chat-Interaktion mit LeAI starten (Requirement 13): Fokusprojekt („Zeig mir das DB UX Design System“), Skills („Was kannst du?“), Stellenabgleich („Passt du zu unserer Stelle?“) und Lebenslauf als PDF
4. THE Site SHALL unter dem Prompt-Bereich ohne weitere Interaktion in dieser Reihenfolge anzeigen: Fokusprojekt mit der größten Fläche, weitere Hauptprojekte, Kurzfassung des Skill-Profils, About, Frühere Projekte, Kontakt
5. THE Site SHALL jedes Projekt in der Übersicht mit einem nutzenorientierten Titel, einem Einzeiler und höchstens einer Kennzahl anzeigen
6. THE Site SHALL das About in drei bis vier Sätzen nach dem Muster aus `docs/leitlinien-portfolio.md` aufbauen: was Lea für wen tut, Belege mit Zahlen, für welche Rolle sie offen ist
7. THE Site SHALL alle Inhalte der Startseite ohne JavaScript und ohne Nutzung der Persona zugänglich machen

### Requirement 2: Hauptprojekte

**User Story:** Als Recruiter*in möchte ich Leas wichtigste Arbeit und ihren eigenen Anteil daran verstehen.

#### Acceptance Criteria

1. THE Site SHALL folgende Hauptprojekte als Case Study enthalten:
   1. DB UX Design System (Fokusprojekt) als Klammer mit zwei Kapiteln (Entscheidung Lea 20.12.2026):
      - Kapitel 1 „Das System“: Foundation, Component Library und Doku, Figma-Library im Aufbau des Codes, adaptives Konzept und Tokens
      - Kapitel 2 „Mit KI am System arbeiten“: KDB, Kiro-Power `db-ux-ds-design`, Projektmanagement mit Kiro und die Figma-Plugins (DB Custom Color Importer, DB Logo Importer, DB Figma Release, DB Icon Studio), die mit KI entstanden sind
   2. Die Startseite zeigt das Fokusprojekt als einen Block mit beiden Kapiteln; jede Case Study eines Kapitels zeigt eine Kapitel-Navigation
2. THE Site SHALL bei jedem Hauptprojekt außer dem Fokusprojekt in einem Satz zeigen, wie es auf das Fokusprojekt einzahlt
3. WHERE die Case Study zum DB UX Design System angezeigt wird, THE Site SHALL Leas Rolle „Design Lead des DB UX Design Systems“ und ihre Beiträge nach Leas Notizen zu ihrem Anteil (Teil A, nur lokal) nennen und klar von der Arbeit des Teams abgrenzen
4. WHERE ein Beitrag vollständig von Lea stammt (Plugins, Power, Initiierung und Erstbefüllung der KDB), THE Site SHALL das ausdrücklich so ausweisen
5. THE Site SHALL den DB Icon Exporter höchstens als Nebenpunkt in der Plugin-Case-Study zeigen
6. WHERE Lea Tides als vorzeigbar freigibt, THE Site SHALL Tides als Case Study „App, mit KI gebaut“ aufnehmen, mit der Entscheidung, warum und wofür KI eingesetzt wurde; bis dahin SHALL die Site Tides und das eigene Design System nicht als eigenes Projekt führen
7. THE Site SHALL bei jedem Projekt mit KI-Einsatz zeigen, wofür KI eingesetzt wurde und welche Entscheidungen Lea selbst getroffen hat

### Requirement 3: Frühere Projekte

**User Story:** Als Recruiter*in möchte ich sehen, welche UX/UI-Erfahrung Lea vor der DB gesammelt hat.

#### Acceptance Criteria

1. THE Site SHALL ALDI SÜD Digital, STIHL (zusammengefasst aus STIHL Direct, Arbeiten bei STIHL und STIHL Career) und Riese & Müller als Frühere Projekte enthalten
2. THE Site SHALL bei jedem Früheren Projekt Aspekte rund um Design Systems hervorheben, z. B. Komponenten, Styleguides und Konsistenz über Kanäle, soweit das Archiv sie belegt
3. THE Site SHALL Texte und Medien aus dem Archiv übernehmen, die Texte im Raster aus Requirement 4 neu schreiben und die Medien für das Web optimieren
4. THE Site SHALL keine weiteren Projekte aus dem Archiv aufnehmen, außer Lea gibt sie frei

### Requirement 4: Kompaktes Raster für Case Studies

**User Story:** Als Besucher*in möchte ich jede Case Study in unter zwei Minuten erfassen und verstehen, wie Lea denkt und entscheidet.

#### Acceptance Criteria

1. THE Site SHALL jede Case Study mit einem nutzenorientierten Titel beginnen; die Projektbezeichnung SHALL nur im Steckbrief stehen
2. THE Site SHALL direkt unter dem Titel einen hervorgehobenen Überblick zeigen: was das Projekt ist, Leas Rolle und Aufgabe darin, dazu bis zu drei Kennzahlen; bei Projekten ohne KI-Einsatz sind die Kennzahlen optional. Die Entscheidungen im Muster „Wir haben X gewählt, weil Y“ stehen in den Änderungen (Input Lea 20.12.2026)
3. THE Site SHALL jede Case Study danach in dieser Reihenfolge aufbauen:
   1. Steckbrief: Projekt, Art, Rolle, Zeitraum, Team, Links
   2. Problem: ein Business- und ein User-Problem
   3. Umsetzung: ein bis drei Änderungen, die Lea gemacht hat, jeweils mit Entscheidung, ausschlaggebendem Constraint und „Mein Anteil“, wenn die Änderung keine vollständig eigene Arbeit ist. Die Überschrift lautet standardmäßig „Umsetzung“ und kann je Projekt eigen sein (DB Design System: „Die drei Bausteine“)
   4. Impact & Learnings: drei bis vier Punkte, jeweils eine Erkenntnis auf Meta-Ebene, die Wirkung, die sie belegt, und optional Kennzahlen. Er ersetzt die früheren Abschnitte Ergebnis, Rolle und „Was ich gelernt habe“ (Input Lea 20.12.2026)
   5. Eingesetzte Skills und Tools als Liste, ohne Links
4. THE Site SHOULD je Case Study etwa 400 Wörter Fließtext pro Sprachversion verwenden, Bildunterschriften nicht mitgezählt. Die Zahl dient als Orientierung und ist keine harte Grenze: Der Build warnt ab 380 Wörtern und deutlicher ab 450, bricht aber nicht ab (Input Lea 20.12.2026)
5. THE Site SHALL je Case Study mindestens ein Bild oder Video mit Bildunterschrift zeigen
6. THE Site SHALL Abschnitte mit Überschriften gliedern und Listen statt langer Absätze nutzen

### Requirement 5: Skill-Profil und Toolset

**User Story:** Als HR-Manager*in möchte ich Leas Kompetenzen und Werkzeuge gebündelt sehen, um sie mit einer Stellenausschreibung abzugleichen.

#### Acceptance Criteria

1. THE Site SHALL ein Skill-Profil mit Kompetenzfeldern anzeigen, mindestens Design Systems, Design Engineering mit KI, UX/UI-Design, Leadership und Strategie sowie Soft Skills
1a. THE Skill-Profil SHALL Kompetenzfelder als Tätigkeitsbereiche und die Einträge darin als Fähigkeiten führen. Aufgaben und Ergebnisse (z. B. Plugins, KDB, Doku) erscheinen als Beleg im Kontexttext, Werkzeuge (z. B. Figma) nur im Toolset
2. THE Site SHALL ein Toolset nach Kategorien gruppiert anzeigen, mindestens Design, Code, KI und Agenten, Kollaboration und Projektplanung
3. THE Site SHALL jedem Hauptprojekt die eingesetzten Skills und Tools aus dem Skill-Profil zuordnen
4. THE Site SHALL das Skill-Profil in der PDF-Fassung vollständig enthalten
5. THE Site SHALL jeden Skill mit mindestens einem Beleg verknüpfen, sodass Besucher*innen vom Skill zum Projekt springen können
6. THE Wissensbasis SHALL zu jedem Skill Synonyme auf Deutsch und Englisch führen, die der Stellenabgleich (Requirement 13) nutzt
7. THE Startseite SHALL nur die zentralen Skills und Tools zeigen (`featured`), sie als Auswahl kennzeichnen und auf das vollständige Skill-Profil im Lebenslauf verlinken. Der Lebenslauf und die PDF-Fassung zeigen alle Skills und Tools

### Requirement 6: Kennzahlen mit Quelle

**User Story:** Als Recruiter*in möchte ich der Wirkung von Leas Arbeit vertrauen können.

#### Acceptance Criteria

1. THE Site SHALL jede Kennzahl mit Quelle und Stand (Monat, Jahr) versehen, z. B. „Figma Analytics, 12/2026“
2. WHERE eine Kennzahl hochgerechnet oder geschätzt ist, THE Site SHALL sie als solche kennzeichnen
3. THE Site SHALL keine Kennzahl veröffentlichen, die Lea nicht freigegeben hat

### Requirement 7: Zweisprachigkeit

**User Story:** Als Besucher*in möchte ich die Site auf Deutsch oder Englisch lesen.

#### Acceptance Criteria

1. THE Site SHALL jede Seite als deutsche und englische Sprachversion unter `/de/` und `/en/` bereitstellen
2. THE Site SHALL auf jeder Seite einen Sprachwechsel anbieten, der zur entsprechenden Seite der anderen Sprachversion führt
3. THE Site SHALL `lang`, `hreflang` und `x-default` korrekt setzen
4. WHEN die Wurzeladresse aufgerufen wird, THE Site SHALL je nach bevorzugter Browsersprache auf `/de/` oder `/en/` weiterleiten und auf `/en/` zurückfallen, ohne Cookies zu setzen
5. IF für eine Seite eine Sprachversion fehlt, THEN THE Build SHALL fehlschlagen

### Requirement 8: PDF-Fassung

**User Story:** Als Lea möchte ich mein Portfolio als PDF verschicken, ohne eine zweite Fassung pflegen zu müssen.

#### Acceptance Criteria

1. THE Build SHALL aus der Site je Sprache ein PDF mit Positionierung, Skill-Profil, Kurzfassungen aller Case Studies, Lebenslauf und Kontakt erzeugen
2. THE PDF-Fassung SHALL aus denselben Inhalten wie die Site entstehen
3. THE PDF-Fassung SHALL im Format A4 erscheinen, mit lesbaren Seitenumbrüchen, ohne abgeschnittene Bilder und mit Links, die anklickbar bleiben
4. THE Site SHALL auf jeder Sprachversion einen Download-Link zur PDF-Fassung dieser Sprache anbieten

### Requirement 9: Gestaltung mit eigenem Design System

**User Story:** Als Lea möchte ich mit der Site zeigen, dass ich Design Systems baue und nutze.

#### Acceptance Criteria

1. THE Site SHALL Tokens, Stile und Komponenten aus dem Design-System-Paket verwenden, eingebunden über ein festes Release-Tag
2. THE Site SHALL fehlende Bausteine, die über das Portfolio hinaus nützlich sind, im Design System ergänzen und portfolio-spezifische Bausteine im Portfolio-Repo anlegen; beide SHALL Tokens und Klassen-Konventionen des Design-System-Pakets einhalten
3. THE Site SHALL ein helles und ein dunkles Farbschema anbieten, der Systemeinstellung folgen und eine manuelle Wahl ohne Cookie speichern
4. THE Site SHALL `prefers-reduced-motion` respektieren
5. THE Site SHALL mobile first aufgebaut sein und von 320 px Breite bis Desktop ohne horizontales Scrollen funktionieren

### Requirement 10: Qualität, Barrierefreiheit, Datenschutz

**User Story:** Als Besucher*in möchte ich eine schnelle, zugängliche Seite, die mich nicht trackt.

#### Acceptance Criteria

1. THE Site SHALL WCAG 2.2 Level AA erfüllen
2. THE Build SHALL eine automatische Prüfung mit axe für alle Seiten in beiden Sprachen und beiden Farbschemata enthalten und bei Verstößen fehlschlagen
3. THE Site SHALL in Lighthouse (Desktop, lokaler Build) mindestens 95 in Performance, Accessibility, Best Practices und SEO erreichen
4. THE Site SHALL keine Cookies, kein Tracking und keine Ressourcen von Drittanbietern laden; Schriften SHALL selbst gehostet werden. Die anonyme Nutzungszählung von LeAI (Requirement 13.18) gilt nicht als Tracking, weil sie weder Kennungen noch Daten über Besucher*innen speichert
5. THE Site SHALL eine Content Security Policy als Meta-Tag setzen
6. THE Site SHALL Impressum und Datenschutzerklärung in beiden Sprachen enthalten

### Requirement 11: Öffentliche und interne Inhalte

**User Story:** Als Lea möchte ich das Portfolio veröffentlichen, ohne interne Informationen der DB preiszugeben.

#### Acceptance Criteria

1. THE Site SHALL keine internen Links enthalten (z. B. GitLab, SharePoint, Teams, Intranet, private Figma-Dateien)
2. THE Site SHALL Case Studies überwiegend mit öffentlichen Quellen belegen, z. B. GitHub-Repos, die Doku-Plattform und Figma-Community-Plugins
3. WHERE Interner Inhalt verwendet wird, THE Repo SHALL ihn in einer Freigabeliste mit Datei, Herkunft und Freigabe durch Lea führen
4. WHILE das Repo privat ist, THE Site SHALL `noindex` setzen

### Requirement 12: Veröffentlichung

**User Story:** Als Lea möchte ich die Site lokal entwickeln und später ohne Umbau auf GitHub Pages veröffentlichen.

#### Acceptance Criteria

1. THE Repo SHALL einen Befehl für die lokale Entwicklung und einen für den statischen Build inklusive PDF-Fassungen bereitstellen
2. THE Repo SHALL einen GitHub-Actions-Workflow enthalten, der die Site baut, prüft und auf GitHub Pages veröffentlicht; der Workflow SHALL erst aktiv werden, wenn Lea ihn freigibt
3. WHEN die Site veröffentlicht ist, THE Site SHALL unter `lea-perchermeier.de` erreichbar sein
4. THE Repo SHALL das Archiv nicht mit ausliefern und nur die verwendeten, optimierten Medien in den Build aufnehmen

### Requirement 13: Persona „Frag mich, ich zeig's dir“

**User Story:** Als Besucher*in möchte ich Lea Fragen stellen, kurze Antworten mit Beleg bekommen und das Wichtigste für meine Stelle mitnehmen.

Die Persona wird in zwei Stufen gebaut:
- **Stufe 1** gehört zur Kern-Site.
- **Stufe 2** folgt danach.

Sie heißt LeAI. Ihr Visual steht noch aus.

#### Acceptance Criteria – Stufe 1 (Kern-Site)

1. THE Site SHALL den Prompt-Bereich aus Requirement 1 mit Eingabefeld und Vorschlägen bereitstellen
2. WHEN Besucher*innen in den Prompt-Bereich klicken oder ihn per Tastatur auslösen, THE Site SHALL den Chat in einem modalen Dialog mit Backdrop öffnen und dort bedienbar machen; der Dialog SHALL sich nicht schon beim Fokussieren öffnen (WCAG 3.2.1)
3. WHEN ein Vorschlag gewählt wird, THE Site SHALL den Dialog öffnen, den Vorschlag als Frage senden und die vorbereitete Antwort mit Link zum Beleg zeigen; Vorschläge SHALL keine Sprungmarken sein
4. WHEN eine freie Frage gesendet wird, THE Site SHALL sie über Fragetext und Varianten der Wissensbasis erkennen (Groß- und Kleinschreibung, Umlaute, Satzzeichen, ein Tippfehler in längeren Wörtern), bei zwei gleich guten Treffern mit „Meinst du …?“ zurückfragen und eine unbekannte Frage ehrlich als unbekannt beantworten, ohne zu raten
4a. WHILE Besucher*innen tippen, THE Site SHALL bis zu drei passende Fragen vorschlagen; nach jeder Antwort SHALL sie bis zu drei passende Folgefragen anbieten, die noch nicht gestellt wurden
4b. WHEN eine Antwort vorbereitet wird, THE Site SHALL im Chat drei Punkte als Schreib-Hinweis zeigen, abhängig von der Motion-Stufe (pulsierend, ruhig blinkend oder statisch)
4c. THE Dialog SHALL auf dem Smartphone fast den ganzen Bildschirm und auf dem Desktop eine große Fläche einnehmen
4e. IF keine vorbereitete Antwort passt, THEN THE Site SHALL alle Inhalte der Site (Projekte, Skills, Tools, Lebenslauf, Über mich) durchsuchen und bis zu drei passende Stellen als Links anbieten, eine pro Quelle; Platzhalter wie `[TODO]` SHALL dabei nicht erscheinen
4d. THE Build SHALL jede Frage und jede Variante der Wissensbasis in beiden Sprachen als Test ausführen und fehlschlagen, wenn sie nicht zur eigenen Antwort führt
5. WHERE JavaScript nicht verfügbar ist, THE Site SHALL das Formular an `/[lang]/ask/` senden und jeden Vorschlag als normalen Link zum Beleg anbieten
6. THE Site SHALL den Prompt-Bereich und den Dialog kenntlich als Leas digitale Persona ausweisen, deren Antworten Lea vorbereitet hat
7. THE Site SHALL die Antworten aus der Wissensbasis (`src/content/leai.yaml`) nehmen; nur von Lea freigegebene Antworten SHALL veröffentlicht werden

#### Acceptance Criteria – Stufe 2

8. THE Persona SHALL in der ersten Person als Leas digitale Persona antworten und dauerhaft kenntlich machen, dass sie nicht Lea selbst ist
9. THE Persona SHALL regelbasiert im Browser arbeiten, ohne Sprachmodell und ohne Drittanbieter, und die CSP aus Requirement 10 einhalten. Antworten SHALL im Browser entstehen; einziger Server-Kontakt ist Leas eigener Endpunkt für die Nutzungszählung (13.18, 13.19)
10. THE Persona SHALL Antworten nur aus der Wissensbasis erzeugen und Fragen über Varianten, Synonyme und Tippfehler-Toleranz erkennen, auf Deutsch und Englisch
11. WHEN eine Frage erkannt wird, THE Persona SHALL im Dialog eine Antwortkarte zeigen: höchstens drei Sätze, ein Link zum Beleg und bis zu drei Folgefragen als Vorschläge
12. WHEN Besucher*innen „Zeig es mir“ wählen, THE Persona SHALL den Dialog schließen, zum Beleg scrollen und ihn hervorheben; bei `prefers-reduced-motion` SHALL sie ohne Animation springen
13. THE Persona SHALL an jeder Antwortkarte „Woher weiß ich das?“ anbieten und dann den Wissenseintrag mit Quelle zeigen
14. IF eine Frage nicht erkannt wird, THEN THE Persona SHALL das offen sagen, passende Themen und den Kontakt anbieten und SHALL nicht raten
15. THE Persona SHALL ermöglichen, Antwortkarten in eine Mappe zu legen und die Mappe als PDF herunterzuladen, erzeugt im Browser oder aus vorab gebauten Teilen
16. WHEN eine Stellenanzeige eingefügt wird, THE Persona SHALL sie lokal mit dem Skill-Profil abgleichen, passende Skills mit Belegen und nicht abgedeckte Anforderungen offen anzeigen und das Ergebnis in die Mappe übernehmen lassen
17. THE Site SHALL eine Agenten-Fassung bereitstellen (`llms.txt` und eine Markdown- oder JSON-Fassung des Profils), erzeugt aus der Wissensbasis, dazu einen Prompt zum Kopieren für eigene KI-Assistenten
18. THE Persona SHALL auf der Live-Site jede Frage als anonymen Tageszähler an Leas Endpunkt melden: Art der Antwort, Antwort-ID, Sprache und Quelle der Frage, ohne Fragetext, ohne Kennung und ohne Speicherung im Browser (Input Lea 29.12.2026)
19. IF die Persona eine Frage nicht beantworten kann, THEN THE Persona SHALL anbieten, sie per Klick an Lea zu senden, und dabei sagen, was gesendet wird; erst nach dem Klick SHALL der Fragetext übertragen werden, und der Endpunkt SHALL ihn nach höchstens sechs Monaten löschen (Input Lea 29.12.2026)
18. THE Build SHALL alle Beispielfragen und Varianten der Wissensbasis als Tests ausführen und fehlschlagen, wenn eine Frage nicht zur erwarteten Antwort führt
19. THE Persona SHALL keine Eingaben speichern oder übertragen; eingefügte Stellenanzeigen SHALL das Gerät nicht verlassen
20. THE Persona SHALL ein eigenes Visual haben, ohne Tastatur- und Screenreader-Bedienung oder `prefers-reduced-motion` zu beeinträchtigen
21. THE PDF-Fassung aus Requirement 8 SHALL die Persona nicht enthalten

## Offene Punkte

1. **Domain:** Soll `lea-perchermeier.de` per DNS direkt auf GitHub Pages zeigen (von GitHub empfohlen), oder soll der bisherige Host weiterleiten? Muss erst zur Veröffentlichung entschieden sein.
2. **Lebenslauf:** Welche Stationen soll er enthalten, und gibt es ein Foto?
3. **Kontakt:** Angenommen ist `hallo@lea-perchermeier.de` aus dem alten Portfolio.
4. **Kennzahlen:** Welche Werte liefern Figma Library Analytics und die Messungen an den internen Plugins?
5. **Visual von LeAI:** steht noch aus.

## Entscheidungen (20.12.2026)

- **Stack:** Astro als statische Site, React nur für interaktive Teile.
- **Design-System-Paket:** `leape/design-system` ist privat und wird trotzdem genutzt. Fehlende Bausteine dürfen im Design System selbst weiterentwickelt werden.
- **Persona:** heißt LeAI.
- **Rolle bei der DB:** Design Lead des DB UX Design Systems seit 2022. Die Arbeit am DB UX Design System begann 2022.
