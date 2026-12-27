/** A text file as material for the agent. It is read in the browser and put into the brief, where it can be seen and changed. */
import { parseScript } from '../common/script-text.ts';

export const ACCEPT = '.txt,.md,.markdown,.srt,.vtt,.csv,.html,.htm';
export const MAX_BRIEF = 20_000;
const MAX_BYTES = 2_000_000;

/** The words of a saved web page, without its scripts, styles and menus. Parsing this way runs nothing and loads nothing. */
function pageText(html: string): string {
  const page = new DOMParser().parseFromString(html, 'text/html');
  page.querySelectorAll('script, style, noscript, template, svg, nav, header, footer').forEach((e) => e.remove());
  page.querySelectorAll('p, div, li, h1, h2, h3, h4, h5, h6, tr, br, section, article').forEach((e) => e.append('\n'));
  return page.body.textContent ?? '';
}

export async function readFileText(file: File): Promise<string> {
  const ext = /\.[^.]+$/.exec(file.name.toLowerCase())?.[0] ?? '';
  if (!ACCEPT.split(',').includes(ext)) throw new Error('This file type cannot be read yet. Use a text, Markdown, subtitle, CSV or web page file.');
  if (file.size > MAX_BYTES) throw new Error('This file is larger than 2 MB. Cut it down to the part the video is about.');
  const raw = (await file.text()).replace(/\r\n?/g, '\n');
  const text = ext === '.srt' || ext === '.vtt' ? parseScript(raw, file.name).join('\n\n') : ext.startsWith('.htm') ? pageText(raw) : raw;
  const clean = text.replace(/[ \t]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  if (!clean) throw new Error('No text was found in this file.');
  return clean;
}

/** Puts the file after what is already written, and says how much did not fit. */
export function addToBrief(brief: string, text: string): { brief: string; cut: number } {
  const all = brief.trim() ? `${brief.trim()}\n\n${text}` : text;
  return { brief: all.slice(0, MAX_BRIEF), cut: Math.max(0, all.length - MAX_BRIEF) };
}
