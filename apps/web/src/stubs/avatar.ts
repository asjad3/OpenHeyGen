import type { StubList } from './types.ts';

export const avatar = {
  'avatar-shot': {
    title: 'Shots with movement', will: 'Films the avatar walking, turning or using their hands in a place you describe, not only speaking to the camera.',
    needs: 'A stage for making video from a photo and a written description in the provider contract, a local model or service behind it, and a kind of scene that keeps the clip.',
    runs: 'runner', start: 'packages/contracts/src/provider.ts', instead: { label: 'Make a speaking video', href: '#/avatar' },
  },
  'avatar-look': {
    title: 'Another look for an avatar', will: 'Keeps the same face and changes the clothes, the place or the pose, then saves it as a second picture of the avatar.',
    needs: 'Several pictures per avatar in the project data, and an image model that keeps a face the same. The new picture has to carry the consent of the first one.',
    runs: 'runner', start: 'packages/contracts/src/project.ts', instead: { label: 'Add another photo', href: '#/avatars?new=1' },
  },
  'avatar-from-video': {
    title: 'An avatar from a video', will: 'Learns from a short recording how a person moves and speaks, so the avatar has their own gestures.',
    needs: 'A recorder or file picker with the same consent questions, and a model on your computer that turns a clip into an avatar.',
    runs: 'runner', start: 'apps/web/src/pages/avatars/create-avatar.tsx', instead: { label: 'Use a photo', href: '#/avatars?new=1' },
  },
  'voice-clone': {
    title: 'Clone a voice', will: 'Makes a voice from a short recording of yourself, or of someone who agreed.',
    needs: 'A cloning call in the voice stage of the provider contract, a local model or service that offers it, and the consent questions for voices before anything is sent.',
    runs: 'runner', start: 'packages/contracts/src/provider.ts', instead: { label: 'Choose a voice source', href: '#/settings?stage=voice' },
  },
  'voice-design': {
    title: 'Design a voice', will: 'Makes a new voice from a written description, such as calm, low and a little rough.',
    needs: 'A design call in the voice stage of the provider contract, and a model or service that can make a voice from words.',
    runs: 'runner', start: 'packages/contracts/src/provider.ts', instead: { label: 'Choose a voice source', href: '#/settings?stage=voice' },
  },
  'voice-match': {
    title: 'Voices that fit an avatar', will: 'Looks at the avatar you picked and puts the voices that suit it at the top of the list.',
    needs: 'A short description of each avatar, and a way to compare it with the details of a voice. Nothing about the face may be guessed without the user asking for it.',
    runs: 'page', start: 'apps/web/src/pages/voices/browser.tsx',
  },
  'voice-tags': {
    title: 'Filter by age, style and use', will: 'Narrows the list to voices that sound young or old, or that suit news, stories or adverts.',
    needs: 'These details in the voice type of the provider contract, filled in by the sources that know them.',
    runs: 'page', start: 'packages/contracts/src/provider.ts',
  },
  'speech-to-speech': {
    title: 'Speak it yourself in another voice', will: 'Takes your recording with its timing and feeling, and says the same words in the voice you chose.',
    needs: 'A speech to speech call in the voice stage of the provider contract, and a model or service that offers it.',
    runs: 'runner', start: 'packages/contracts/src/provider.ts',
  },
} as const satisfies StubList;
