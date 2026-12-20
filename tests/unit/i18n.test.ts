import { describe, expect, it } from 'vitest';
import { isLocale, localizedPath, otherLocale } from '../../src/i18n/ui';

describe('i18n helpers', () => {
  it('prefixes paths with the language', () => {
    expect(localizedPath('de', '/')).toBe('/de/');
    expect(localizedPath('en', '/cv/')).toBe('/en/cv/');
    expect(localizedPath('en', 'cv/')).toBe('/en/cv/');
  });

  it('switches to the other language', () => {
    expect(otherLocale('de')).toBe('en');
    expect(otherLocale('en')).toBe('de');
  });

  it('accepts only de and en', () => {
    expect(isLocale('de')).toBe(true);
    expect(isLocale('en')).toBe(true);
    expect(isLocale('fr')).toBe(false);
    expect(isLocale(undefined)).toBe(false);
  });
});
