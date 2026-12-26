/**
 * Spam protection for the contact address (Lea, 24.12.2026): the plain address never
 * appears in the static HTML. Pages render the "hallo [at] example.de" form, a script puts
 * the real address and the mailto link together in the browser (Email.astro, LeAIChat).
 */
const AT = ' [at] ';
/** Local part and domain of an address. */
export function splitEmail(email: string): { user: string; domain: string } {
  const at = email.lastIndexOf('@');
  return { user: email.slice(0, at), domain: email.slice(at + 1) };
}
/** Non-clickable fallback shown without JavaScript: "hallo [at] lea-perchermeier.de". */
export function hideEmail(email: string): string {
  const { user, domain } = splitEmail(email);
  return `${user}${AT}${domain}`;
}
/** Replaces every occurrence of the address in a text with its hidden form. */
export function hideEmailIn(text: string, email: string): string {
  return text.split(email).join(hideEmail(email));
}
/** Turns hidden addresses in a text back into real ones (browser only). */
export function revealEmails(text: string): string {
  return text.replace(/([\w.+-]+) \[at\] ([\w-]+(?:\.[\w-]+)+)/g, '$1@$2');
}
