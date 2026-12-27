import type { StubList } from './types.ts';

export const frame = {
  'ask-assistant': {
    title: 'Ask Vee',
    will: 'Vee will be a helper you can ask about the app, or tell to do something in it, such as "make a tall version of my last video".',
    needs: 'A chat panel that opens from this button, a text model behind the provider contract, and a short list of actions the helper may take in the app.',
    runs: 'runner', start: 'apps/web/src/shell/top-actions.tsx',
  },
  'code-access': {
    title: 'Make videos from code',
    will: 'Other programs will be able to start a video and collect the finished file.',
    needs: 'Requests on the local runner that take a project file and return a job, plus a page here with the address, a token and examples.',
    runs: 'runner', start: 'apps/runner/src/server.mjs', instead: { label: 'Open integrations', href: '#/integrations' },
  },
  'invite-people': {
    title: 'Invite people',
    will: 'You will be able to invite others, so you can work on the same projects.',
    needs: 'Accounts, shared storage for projects and rights per person. Projects are kept only in this browser today, so this needs a server first.',
    runs: 'account', start: 'apps/web/src/shell/sidebar.tsx', instead: { label: 'Open projects', href: '#/projects' },
  },
} as const satisfies StubList;
