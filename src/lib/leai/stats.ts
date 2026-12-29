/**
 * LeAI usage counting (design.md, "LeAI › Nutzungszählung"). The chat reports which
 * prepared answer a question reached, as an anonymous counter without the question text,
 * to Lea's own endpoint at all-inkl (repo leape/leai-stats). Question texts are sent only
 * when the visitor clicks "send to Lea" under an unknown question.
 *
 * Nothing is stored in the browser and no visitor ID is sent. The privacy policy
 * (src/pages/[lang]/privacy.astro) and LeAI's "privacy" answer describe this; change them
 * together.
 */
import type { Lang } from './match';

export const STATS_ENDPOINT = 'https://stats.lea-perchermeier.de/collect.php';
/** Events are counted only on the live site, never in development, previews or tests. */
export const LIVE_HOSTS = ['lea-perchermeier.de', 'www.lea-perchermeier.de'];
/** Same limit as the endpoint. */
export const QUESTION_MAX_LENGTH = 500;

/** How LeAI handled a question. */
export type StatsKind = 'answer' | 'choices' | 'search' | 'unknown';
/** Where the question came from. */
export type StatsVia = 'typed' | 'entry' | 'suggestion' | 'choice' | 'topic';

export type StatsEvent = {
  type: 'event';
  kind: StatsKind;
  /** Answer ID, only for kind "answer". */
  id?: string;
  lang: Lang;
  via: StatsVia;
};
export type StatsQuestion = { type: 'question'; text: string; lang: Lang };

export function eventPayload(kind: StatsKind, lang: Lang, via: StatsVia, id?: string): StatsEvent {
  return kind === 'answer' && id
    ? { type: 'event', kind, id, lang, via }
    : { type: 'event', kind, lang, via };
}

/** Trimmed question with collapsed whitespace, cut to the endpoint's limit. */
export function questionPayload(text: string, lang: Lang): StatsQuestion {
  // Cut by code points, like the endpoint, so no emoji is split in half.
  const clean = Array.from(text.replace(/\s+/g, ' ').trim()).slice(0, QUESTION_MAX_LENGTH).join('');
  return { type: 'question', text: clean, lang };
}

function post(body: StatsEvent | StatsQuestion): Promise<Response> {
  // text/plain keeps this a CORS simple request without preflight; no credentials.
  return fetch(STATS_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain' },
    body: JSON.stringify(body),
    credentials: 'omit',
    keepalive: true,
    referrerPolicy: 'no-referrer',
  });
}

export function isLive(hostname: string): boolean {
  return LIVE_HOSTS.includes(hostname);
}

/** Counts one question. Fire and forget: a failure never affects the chat. */
export function countQuestion(kind: StatsKind, lang: Lang, via: StatsVia, id?: string): void {
  if (typeof window === 'undefined' || !isLive(window.location.hostname)) return;
  post(eventPayload(kind, lang, via, id)).catch(() => undefined);
}

/** Sends a question LeAI could not answer, after the visitor clicked. True when it arrived. */
export async function sendQuestion(text: string, lang: Lang): Promise<boolean> {
  const body = questionPayload(text, lang);
  if (!body.text) return false;
  try {
    const response = await post(body);
    return response.status === 204;
  } catch {
    return false;
  }
}
