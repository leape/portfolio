/**
 * Light inline markup for keywords in running text (Input Lea 20.12.2026): **word** is shown
 * bold. Only used where a field allows it (e.g. the case study summary).
 */
export type Segment = { text: string; strong: boolean };

export function emphasis(text: string): Segment[] {
  return text
    .split(/(\*\*[^*]+\*\*)/)
    .filter((part) => part !== '')
    .map((part) =>
      part.startsWith('**') && part.endsWith('**')
        ? { text: part.slice(2, -2), strong: true }
        : { text: part, strong: false },
    );
}

/** The same text without markup, e.g. for cards, search and meta texts. */
export function plain(text: string): string {
  return text.replace(/\*\*([^*]+)\*\*/g, '$1');
}
