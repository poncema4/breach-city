import { expect, it, vi } from 'vitest';

vi.stubGlobal('addEventListener', () => {}); // the guide listens for clicks as soon as it is loaded
const { lookUp } = await import('../src/ui/ask');

/** What people really type at the night desk, and what the first answer has to be about. */
const ASKED: [string, RegExp][] = [
  ['Did the Woolworths hackers get credit cards?', /card details, bank details and passwords were not affected/],
  ['Is MFA by text message safe?', /physical key or a passkey/],
  ['how does ransomware spread?', /ransomware/i],
  ['What happened in Berlin?', /Berlin|files were published/],
  ['what is a deepfake', /fake picture, voice or video/],
  ['how do I turn off the music', /music|sound/i],
];
for (const [q, about] of ASKED) it(`answers: ${q}`, async () => { const r = await lookUp(q); expect(r[0]?.sure).toBe(true); expect(r[0].answer).toMatch(about); });
for (const q of ['who won the world cup', 'asdf qwerty']) it(`does not pretend to know: ${q}`, async () => { expect((await lookUp(q)).some((x) => x.sure)).toBe(false); });
