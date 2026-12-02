import { formatTags, parseTags } from '../videoTags';

test('trims entries, skips empty and exact duplicates, and keeps case and interior spaces', () => {
  expect(parseTags(' Java ,, java, Java, blue  sky, ')).toEqual(['Java', 'java', 'blue  sky']);
  expect(parseTags(' , , ')).toEqual([]);
});

test('round-trips stored tags containing commas, quotes and line breaks', () => {
  const tags = ['rock, pop', 'un "directo"', 'dos\nlíneas'];
  expect(parseTags(formatTags(tags))).toEqual(tags);
});

test.each(['  "sin cerrar', '"cerrado" otro'])('rejects malformed quoted tag %s', (input) => {
  expect(parseTags(input)).toBeNull();
});
