// @vitest-environment jsdom
import { expect, test } from 'vitest';
import { addToBrief, MAX_BRIEF, readFileText } from '../agent/files.ts';

const file = (name: string, text: string) => ({ name, size: text.length, text: async () => text }) as File;

test('subtitles lose their timings, web pages their scripts and menus, and text stays as written', async () => {
  expect(await readFileText(file('talk.SRT', '1\r\n00:00:01,000 --> 00:00:02,000\r\nHello there.\r\n'))).toBe('Hello there.');
  expect(await readFileText(file('page.html', '<nav>Home</nav><h1>Title</h1><p>Body <b>text</b>.</p><script>alert(1)</script>'))).toBe('Title\nBody text.');
  expect(await readFileText(file('notes.md', '# Plan\r\n\r\n\r\n\r\n- one'))).toBe('# Plan\n\n- one');
});

test('what cannot be read says why', async () => {
  await expect(readFileText(file('deck.pdf', 'x'))).rejects.toThrow('cannot be read yet');
  await expect(readFileText(file('empty.txt', '  \n'))).rejects.toThrow('No text');
  await expect(readFileText({ name: 'big.txt', size: 3_000_000 } as File)).rejects.toThrow('larger than 2 MB');
});

test('the file goes after the idea and the overflow is counted', () => {
  expect(addToBrief('Idea ', 'Notes')).toEqual({ brief: 'Idea\n\nNotes', cut: 0 });
  expect(addToBrief('', 'a'.repeat(MAX_BRIEF + 5))).toMatchObject({ cut: 5 });
});
