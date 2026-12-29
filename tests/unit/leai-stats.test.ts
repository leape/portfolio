import { describe, expect, it } from 'vitest';
import {
  eventPayload,
  isLive,
  questionPayload,
  QUESTION_MAX_LENGTH,
} from '../../src/lib/leai/stats';

// LeAI usage counting (design.md, "LeAI › Nutzungszählung").
describe('LeAI stats payloads', () => {
  it('sends the answer ID only for answers', () => {
    expect(eventPayload('answer', 'de', 'typed', 'focus')).toEqual({
      type: 'event',
      kind: 'answer',
      id: 'focus',
      lang: 'de',
      via: 'typed',
    });
    expect(eventPayload('unknown', 'en', 'typed', 'unknown')).toEqual({
      type: 'event',
      kind: 'unknown',
      lang: 'en',
      via: 'typed',
    });
  });

  it('never carries question text in an event', () => {
    const payload = eventPayload('search', 'de', 'typed');
    expect(Object.keys(payload).sort()).toEqual(['kind', 'lang', 'type', 'via']);
  });

  it('trims a sent question and cuts it by code points', () => {
    expect(questionPayload('  Wie   geht es\n dir? ', 'de')).toEqual({
      type: 'question',
      text: 'Wie geht es dir?',
      lang: 'de',
    });
    const long = questionPayload('😀'.repeat(QUESTION_MAX_LENGTH + 10), 'en').text;
    expect(Array.from(long)).toHaveLength(QUESTION_MAX_LENGTH);
    expect(long.endsWith('😀')).toBe(true);
  });

  it('counts only on the live site', () => {
    expect(isLive('lea-perchermeier.de')).toBe(true);
    expect(isLive('www.lea-perchermeier.de')).toBe(true);
    expect(isLive('localhost')).toBe(false);
    expect(isLive('leape.github.io')).toBe(false);
  });
});
