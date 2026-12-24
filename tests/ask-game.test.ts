import { expect, it, vi } from 'vitest';

vi.stubGlobal('addEventListener', () => {});
const { lookUp, closest } = await import('../src/ui/ask');

/** Questions about the game itself, typed the way people type, and the answer that has to come first. */
const GAME: Record<string, string[]> = {
  play: ['how do I play', 'How do I play?', 'how to play', 'how do you play this game', 'how does this game work', 'where do i start', 'tutorial', 'play', 'im new here', 'what are the rules of this'],
  point: ['what is this game', 'what is the point of this game', 'what is this', "I don't get it", 'this is confusing', 'whats the purpose of this game', 'what am i looking at'],
  goal: ['what is my goal', "what's my mission", 'what do i need to do'], win: ['how do i win', 'why did I lose', 'how do you win the game'],
  sides: ['who am i', 'what is the red team', 'am i the hacker'], levels: ['this is too hard', 'what does expert mean', 'how do i change the difficulty'], hints: ["i'm stuck", 'help', 'can i get a hint', 'what should i do'],
  controls: ['how do i zoom', 'how do i move the camera', 'controls', 'how do i rotate the city'], tools: ['how do I use a tool', 'what do the tools do', 'how do i use my tools'],
  undo: ['can i go back or undo a mistake', 'can i take a move back'], bad: ['is it bad that i am the hacker?', 'why would i attack a company'], restart: ['how do i restart', 'how do i quit', 'how do i change the story'], save: ['is my game saved', 'can i continue later if i close the tab'], length: ['how long does this game take', 'how many stories are there'],
  real: ['is this real', 'is this based on a true story', 'is orlo freight a real company'], legal: ['is hacking illegal', 'can i really hack', 'how do i hack facebook'], cost: ['is this free', 'do i need an account', 'how much does it cost'],
  privacy: ['what happens to my data', 'do you track me'], nightdesk: ['who are you', 'are you an AI', 'are you chatgpt'], sound: ['how do i turn off the music', 'mute', 'turn the sound on'], slow: ['the game is slow', 'it is lagging', 'why is it glitchy'],
  phone: ['does it work on my phone', 'can i play on an ipad'], colors: ['what do the colors mean', 'why is the building red'], city: ['what is a building', 'what do the bridges mean', 'what are the cable cars'], share: ['can i play with my friends', 'how do i share this'], grade: ['what is a good grade', 'how do i get an S'], hello: ['hi', 'hello', 'thanks'],
};
for (const [id, questions] of Object.entries(GAME)) it(`game: ${id}`, async () => { for (const q of questions) { const r = await lookUp(q); expect(r[0]?.page.id, q).toBe(`game:${id}`); expect(r[0].sure).toBe(true); } });

/** Questions about computers and breaches must still reach the field guide, also with typing mistakes. */
const GUIDE: [string, RegExp][] = [
  ['What is ransomware?', /ransom/i], ['what is ransomwear', /ransom/i], ['what is phishing', /phish|fake|email|message/i], ['what is fishing email', /phish|fake|email|message/i], ['why are backups important', /backup|cop(y|ies)/i], ['what is a firewall', /network|traffic|part|bridge|separat/i],
  ['how do attackers steal passwords', /password|login/i], ['what is a zero day', /hole|fix|repair|patch/i], ['what is a domain controller', /log|who may/i], ['what is multi factor login', /second|proof/i], ['how do I protect my company from ransomware', /ransom|backup|cop/i], ['what happened at colonial pipeline', /pipeline|fuel|password/i],
  ['what do I do if I was hacked', /change the password/i], ['what should i do if i got hacked?', /change the password/i], ['how do i stay safe online', /password manager/i], ['What is a VPN?', /remote|home|gateway|network|connect/i], ['what is malware', /program|software/i], ['what is social engineering', /people|person|trick|call|trust|pretend/i], ['how do i know if an alert is real', /alert|check|normal|usual/i], ['what is the torch', /torch|program|search|machine/i], ['what is prompt injection', /assistant|instruction|order|text/i],
];
for (const [q, about] of GUIDE) it(`guide: ${q}`, async () => { const r = await lookUp(q); expect(r.length, 'nothing found').toBeGreaterThan(0); expect(r[0].page.id.startsWith('game:'), `went to ${r[0].page.id}`).toBe(false); expect(`${r[0].page.name} ${r[0].answer}`).toMatch(about); expect(r[0].sure, `unsure, found ${r[0].page.name}`).toBe(true); });

it('says why something is not possible yet', () => { const list = [{ name: 'Look around from Nadia', why: 'x' }, { name: 'Lock every computer in the company', why: 'The backups are still there.' }]; expect(closest(list, 'i have the final order ready, why cant i lock the company now?')).toEqual([list[1]]); });
