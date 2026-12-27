/** The phrase with the term written the way it should sound. A phrase without the term is spoken as it is. */
export function sayInPhrase(phrase: string, term: string, say: string): string {
  const found = new RegExp(`(?<![\\p{L}\\p{N}])${term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\p{N}])`, 'giu');
  return phrase.replace(found, () => say).trim();
}
