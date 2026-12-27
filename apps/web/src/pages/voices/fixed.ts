/** The voice that belongs to an avatar. Kept in this browser and used when a new video is made with that avatar. */
import type { VoiceChoice } from '@openheygen/contracts';

const KEY = 'ov.avatar-voices';

export function loadFixed(): Record<string, VoiceChoice> {
  try {
    const all = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, VoiceChoice>;
    return Object.fromEntries(Object.entries(all).filter(([, v]) => typeof v?.providerId === 'string' && typeof v.voiceId === 'string'));
  } catch { return {}; }
}
export const fixedVoice = (avatarId: string | null | undefined): VoiceChoice | null => (avatarId ? loadFixed()[avatarId] ?? null : null);
export function fixVoice(avatarId: string, voice: VoiceChoice | null): Record<string, VoiceChoice> {
  const all = loadFixed();
  if (voice) all[avatarId] = voice; else delete all[avatarId];
  localStorage.setItem(KEY, JSON.stringify(all));
  return all;
}
