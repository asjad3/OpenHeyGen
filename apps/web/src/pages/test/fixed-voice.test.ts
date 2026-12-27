import { beforeEach, expect, test, vi } from 'vitest';
import { draftProject } from '../common/projects.ts';
import { fixedVoice, fixVoice } from '../voices/fixed.ts';

const voice = { providerId: 'p', voiceId: 'v', name: 'Sam', speed: 1, volume: 1 };
beforeEach(() => {
  const kept = new Map<string, string>();
  vi.stubGlobal('localStorage', { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) });
});

test('a new video with the avatar uses its voice, and a chosen voice still wins', () => {
  fixVoice('a', voice);
  expect(draftProject({ avatarId: 'a', scripts: ['one', 'two'] }).scenes.map((s) => s.voice)).toEqual([voice, voice]);
  expect(draftProject({ avatarId: 'a', voice: { ...voice, voiceId: 'w' } }).scenes[0]!.voice!.voiceId).toBe('w');
  expect(draftProject({ avatarId: 'b' }).scenes[0]!.voice).toBeNull();
});

test('the voice can be taken away, and damaged storage is ignored', () => {
  fixVoice('a', voice); fixVoice('a', null);
  expect(fixedVoice('a')).toBeNull();
  localStorage.setItem('ov.avatar-voices', '{broken');
  expect(fixedVoice('a')).toBeNull();
});
