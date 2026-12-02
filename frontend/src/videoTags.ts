export const invalidTags = 'Cierra las comillas de cada tag y separa los tags con comas.';

export function parseTags(text: string): string[] | null {
  const tags = new Set<string>();
  const entry = /\s*(?:"((?:[^"]|"")*)"|([^",\s][^,]*?))?\s*(?:,|$)/y;
  while (entry.lastIndex < text.length) {
    const match = entry.exec(text);
    if (!match) return null;
    const value = (match[1]?.replaceAll('""', '"') ?? match[2] ?? '').trim();
    if (value) tags.add(value);
  }
  return [...tags];
}

export function formatTags(tags: string[]) {
  return tags.map((tag) => (/[,"\r\n]/.test(tag) ? `"${tag.replaceAll('"', '""')}"` : tag)).join(', ');
}
