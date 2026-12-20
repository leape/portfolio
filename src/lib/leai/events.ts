/** Event that opens the one LeAI chat dialog in the navigation rail from anywhere. */
export const OPEN_EVENT = 'leai:open';
export type OpenDetail = { id?: string | undefined; opener?: HTMLElement | null | undefined };
