import { expect, test } from 'vitest';
import { sayInPhrase } from '../glossary/say.ts';

test('only the whole term is written the way it sounds', () => {
  expect(sayInPhrase('Our SQL and sql, not MySQL.', 'SQL', 'sequel')).toBe('Our sequel and sequel, not MySQL.');
  expect(sayInPhrase('We use C++ daily', 'C++', 'see plus plus')).toBe('We use see plus plus daily');
  expect(sayInPhrase('a.b $& a.b', 'a.b', '$1')).toBe('$1 $& $1');
});
