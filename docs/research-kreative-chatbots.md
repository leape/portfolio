# Research: Kreative Chatbots in Portfolios

Stand 20.12.2026. Ziel ist eine Persona, die sich von bestehenden Portfolio-Chats abhebt. Verbreitet ist ein regelbasierter Dialog in einem eigenen Fenster, mit vorgeschlagenen Fragen, Themen und Zeitleisten.

Die Inhalte der Quellen sind sinngemäß wiedergegeben (content was rephrased for compliance with licensing restrictions).

## Muster, die es schon gibt

| Muster | Beispiele | Bewertung für Lea |
|---|---|---|
| **KI-Zwilling mit LLM/RAG**: Ein Sprachmodell beantwortet Fragen auf Basis des Lebenslaufs | [Telltwin](https://www.telltwin.com/) (SaaS), zahlreiche GitHub-Projekte, z. B. [AI Twin Portfolio](https://github.com/sonnysangha/next-gen-ai-portfolio-openai-agentkit-sanity-clerk-nextjs-16), [Gemini AI Twin](https://dev.to/zestm/new-year-new-you-portfolio-challenge-building-deploying-my-portfolio-with-google-cloud-run-2bi) | Massenware, Risiko falscher Angaben, verstößt gegen „kein Drittanbieter“ |
| **Selbst geschriebene Antworten statt erfundener**, Abgleich mit Stellenanzeigen, wöchentliche Lernschleife: unbeantwortete Fragen werden geloggt und zu Tests (über 2.000 Fragen als Gate vor jedem Deploy) | [chat.miguelclavel.com](https://github.com/miguelclavel/chat-portfolio) | Der Stellen-Abgleich ist dort schon umgesetzt. Die Lernschleife bräuchte ein Logging, das widerspricht „kein Tracking“. Die Test-Bank ist eine gute Idee für die Qualität. |
| **LLM im Browser mit regelbasiertem Fallback**, Sprache rein und raus, Navigation per Befehl („zeig mir deine Projekte“) | [A Portfolio That Speaks](https://dev.to/shahriar_haque_abir/a-portfolio-that-talks-back-webllm-voice-and-a-fallback-engine-that-never-fails-1e2p) | Technisch beeindruckend, aber ein Modell mit 1,5 Milliarden Parametern ist für Mobilgeräte schwer. Interessant ist die Navigation. |
| **Begleiter, der weiß, was man gerade ansieht**, und einen zwischen Kapiteln „teleportiert“ | JB Proxie auf [Devpost](https://devpost.com/software/immersive-interactive-portfolio-website) | Kontextbezug ist ein starker Unterschied zu einem Dialog in einem eigenen Fenster |
| **Ein Ort statt eines Portfolios**: Figur mit Stimmungen, erkundbare Welt | [fuch.ai](https://www.awwwards.com/sites/fuch-ai) (Awwwards Honorable Mention) | Sehr kreativ, aber eher für Agenturen. Die Zielgruppe ist HR in Unternehmen. |
| **Chat und Seitenleiste**: Das Ergebnis wächst während des Gesprächs in einer Seitenleiste | Brandi von [UX studio](https://www.uxstudioteam.com/ux-blog/ai-assistant-interface-design) | Gut übertragbar: Das Gespräch erzeugt etwas Bleibendes |
| **„Zeig es mir“ mit Spotlight**: Die Seite wird abgedunkelt, und das passende Element wird hervorgehoben | [GuideHands](https://devpost.com/software/guidehands), [Grafana Pathfinder](https://github.com/grafana/grafana-pathfinder-app/blob/main/docs/developer/engines/interactive-engine.md), [Pointer Copilot](https://docs.pointer.so/ai/copilot) | Aus Onboarding-Tools bekannt, in Portfolios selten |
| **Antworten als UI statt Text** (Generative UI): Karten, Quellen, interaktive Elemente | Muster-Sammlungen von [Orbix](https://www.orbix.studio/blogs/ai-chatbot-ui-design) und [Lazarev](https://www.lazarev.agency/articles/ai-chatbot-ui-design) | Passt genau zu Design Systems |
| **Für Agenten lesbar**: `llms.txt`, eine Markdown-Fassung jeder Seite, MCP-Server | [karthik.nz](https://dev.to/k4rthik_/making-a-personal-website-readable-by-ai-agents-markdown-pages-llmstxt-and-an-mcp-server-2akl), [franprzdev](https://dev.to/franprzdev/i-made-my-portfolio-answer-ai-assistants-directly-mcp-llmstxt-heres-the-setup-445c), Spezifikation [llmstxt.org](https://llmstxt.org/) | Wenig Aufwand, passt zu `@db-ux/agent-cli` und zur KDB |
| **3D-Avatar oder sprechendes Gesicht** | [three.ws](https://github.com/nirholas/three.ws/blob/main/docs/tutorials/personal-ai-site.md) | Schon verbreitet, daher kein Unterscheidungsmerkmal |

## Was die Persona abheben würde

Leas Profil ist Design Systems, Design Engineering und Wissen, das für Agenten strukturiert ist. Die Persona sollte deshalb **mit der Seite arbeiten**, statt neben ihr ein eigenes Gesprächsfenster zu öffnen.

1. **Die Persona als Navigatorin**
   - Sie antwortet in ein bis zwei Sätzen, scrollt zum Beleg auf der Seite und hebt ihn per Spotlight hervor, zum Beispiel eine Case Study, ein Plugin oder eine Kennzahl.
   - Das Portfolio selbst ist die Antwort. Bei einem Dialog im eigenen Fenster steht das Gespräch für sich.
2. **Die Mappe** (Chat und Seitenleiste)
   - Jede Antwort lässt sich als Karte in eine Mappe legen.
   - Recruiter*innen laden die Mappe als PDF herunter oder geben sie an die Fachabteilung weiter.
   - Die Mappe greift auf die vorhandene PDF-Erzeugung zurück.
3. **Abgleich mit einer Stellenanzeige**
   - Die Anzeige wird im Browser mit der Skill-Taxonomie abgeglichen.
   - Das Ergebnis füllt die Mappe mit passenden Belegen und benennt ehrlich, was nicht abgedeckt ist.
   - Die Funktion gibt es auch bei Miguel Clavel. In Verbindung mit der Mappe ist sie eigenständig.
4. **Antworten aus dem Design System**
   - Antworten bestehen aus Komponenten von `@leape/design-system`: Belegkarte, Skill-Chips, Kennzahl, Quellenangabe.
   - Unter jeder Antwort steht „Woher weiß ich das?“ und zeigt den Wissenseintrag mit Quelle. So wird das KDB-Prinzip am eigenen Profil sichtbar.
5. **Agent-ready**
   - `llms.txt` und eine Markdown- oder JSON-Fassung des Profils, erzeugt aus derselben Quelle wie Site und Persona
   - Dazu ein Prompt zum Kopieren, mit dem man die eigene KI über Lea befragen kann
6. **Optional als Easter Egg**
   - Ein Theme- oder Dichte-Schalter, an dem die Persona das Adaptive-Konzept vorführt. Die Seite wechselt dann live die Farbwelt.

**Nicht empfohlen:**
- **Lernschleife mit Logging:** Sie widerspricht „kein Tracking“. Als Alternative kann die Persona eine Frage anbieten, die Besucher*innen per E-Mail an Lea schicken.
- **LLM im Browser:** zu schwer für Mobilgeräte, und es kann Falsches erfinden.
- **3D-Avatar:** schon verbreitet, daher kein Unterscheidungsmerkmal.

**Übernehmen lässt sich die Test-Bank:** Alle Beispielfragen und ihre Varianten werden Tests im Build, damit jede Frage zur richtigen Antwort führt.

## Vorschlag für das Konzept

**„Frag mich, ich zeig's dir.“** Die Persona führt durch die Seite, statt nur zu antworten. Jede Antwort verweist auf einen Beleg, und am Ende hält die besuchende Person eine eigene Mappe zu Lea in der Hand.

| | Regelbasierter Dialog-Chat | Lea |
|---|---|---|
| Ort | Dialog in eigenem Fenster | Auf der Seite, kontextbezogen |
| Antwort | Text, Zeitleiste, Link | Kurztext, Spotlight auf den Beleg, Karte aus dem Design System |
| Ergebnis | Gesprächsverlauf | Mappe als PDF |
| Stellenanzeige | – | Abgleich mit Belegen und Lücken |
| Agenten | – | `llms.txt` und Profil-Fassung, Prompt zum Kopieren |
| Technik | Regeln im Browser | Regeln im Browser, eine Wissensbasis für Site, PDF, Persona und Agenten |
