import type { DefenseId } from '../sim/types';
import { cap, held, host, KEYS, the, whoLong, type Act, type Dataset, type KeyId, type State, varied } from './state';
import { attackHolds, cutOff, DATASETS, goals, needsDoor, neighbours, opens, protocolFor, stage, wanted } from './rules';
import { familyOf, hasMemory, hasNotes, itemOf } from './rooms';
import { cluesFor } from './clues';
import { storyOf } from './stories';
import { stepMoves } from './steps';
import type { LessonId } from './lessons';

/** Everything the attacker can do right now. Uses only what the attacker knows, so the list never gives a defense away. */

type Init = Omit<Act, 'side' | 'id' | 'minutes'> & { id?: string; minutes: number; lesson: LessonId };

/** People who might open an email, in the order they are offered. */
export const READERS: Record<string, { why: string; trust: number }> = {
  'fin-03': { why: 'She opens invoices all day, so one more looks normal. Her laptop can reach very little.', trust: 1 },
  'hrs-01': { why: 'She opens job applications from strangers every day. One more is almost expected.', trust: 0.9 },
  'itd-01': { why: 'He holds powerful logins, but he knows a fake email when he sees one. Big prize, real risk.', trust: 0.5 },
  'dsp-04': { why: 'The night shift is tired and alone. A delivery problem gets opened without a second look.', trust: 0.95 },
  'sal-02': { why: 'She opens contracts from anyone who might buy something.', trust: 0.85 },
  'dsp-05': { why: 'He answers unhappy customers all day, and an urgent file fits right in. His laptop talks to the port.', trust: 0.9 },
  'leg-02': { why: 'Her paperwork arrives from strange addresses all the time.', trust: 0.8 },
};
const READER_ORDER: Record<string, string[]> = {
  invoice: ['fin-03', 'hrs-01', 'itd-01', 'dsp-04', 'sal-02', 'leg-02'],
  'forgotten-login': ['dsp-04', 'itd-01', 'fin-03', 'hrs-01', 'sal-02', 'leg-02'],
  'trusted-update': ['leg-02', 'itd-01', 'fin-03', 'hrs-01', 'dsp-04', 'sal-02'],
  'cold-port': ['dsp-05', 'itd-01', 'dsp-04', 'fin-03'],
  'helpful-assistant': ['hrs-01', 'itd-01', 'sal-02', 'fin-03', 'dsp-04', 'leg-02'],
};

const KNOWN_REASON: Partial<Record<DefenseId, string>> = {
  mfa: 'This door wants a physical key as well as the password.',
  'least-privilege': 'Every laptop here has its own admin password. The one you stole opens nothing else.',
  patching: 'They fixed this hole. The old trick does not work here.',
  'email-filtering': 'Their mail gateway opens attachments first. It will catch this one.',
  'app-allowlisting': 'Only approved programs run here. Your program will not start.',
  'vendor-risk': 'They test supplier updates in a closed room. Yours was caught.',
  'ai-guardrails': 'The assistant no longer takes orders from emails or sends things out by itself.',
  'cloud-permissions': 'In this cloud each key opens one thing, and this is not it.',
  'immutable-backups': 'The backups are locked. Not even an administrator can delete them.',
  logging: 'Copies of the records are kept somewhere you cannot reach.',
  'incident-response': 'The help desk calls people back before it resets anything.',
};

export function attackMoves(s: State): Act[] {
  if (s.phase !== 'live') return [];
  const list: Act[] = [], K = s.knownDefenses, H = held(s);
  const add = (m: Init) => {
    const { id, ...rest } = m;
    list.push({ id: id ?? `${m.kind}:${m.to ?? m.from}`, side: 'attacker', ...rest });
  };
  const lockedBy = (...ids: DefenseId[]) => { const d = ids.find((x) => K.has(x)); return d ? { locked: KNOWN_REASON[d]! } : {}; };
  /** Nothing packed yet, or the bundle sits on a machine that is gone. */
  const lost = (d: Dataset) => !s.packed.has(d) || !H.includes(s.packed.get(d)!);
  const up = (id: string) => s.status[id] === 'healthy' || s.status[id] === 'compromised';

  /** Data leaves the cloud through the customer portal, or through another part of it when that one is off. */
  const way = (from: string) => !varied(s) ? (from === 'cloud-app' ? 'storage' : 'cloud-app') : ['cloud-app', 'storage', 'data'].find((x) => x !== from && up(x)) ?? 'cloud-app';

  list.push(...stepMoves(s));
  const story = storyOf(s);
  if (story && !story.classic) {
    add({ kind: 'wait', id: 'lay-low', group: 'wait', minutes: 45, noise: 0, lesson: 'threat-hunting', label: 'Lay low', why: story.waiting?.(s) ?? 'Suspicion fades while you do nothing. The clock keeps running.' });
    return dressed(s, list);
  }
  const port = s.scenario.id === 'cold-port';

  // ---------------------------------------------------------------- getting in
  const shut = (to: string) => (cutOff(s, 'internet', to) ? { locked: 'They have cut every connection to the outside. Wait for it to open again.' } : {});
  if (!H.length) {
    const id = s.scenario.id;
    if (id === 'forgotten-login' && s.keys.has('contractor')) add({
      kind: 'go', id: 'go:contractor:vpn', key: 'contractor', group: 'get-in', from: 'internet', to: 'vpn', minutes: 10, noise: 1, lesson: 'T1133',
      label: 'Log in with the forgotten password', why: 'Nobody closed this old account, and its password leaked years ago. To the gate you look like staff.',
      ...lockedBy('mfa'), ...shut('vpn') });
    if (id === 'trusted-update' && !s.done.has('prep')) add({
      kind: 'prep', id: 'prep:partner', group: 'look-around', from: 'internet', to: 'partner', minutes: 20, noise: 0, lesson: 'T1195.002',
      label: 'Learn how the supplier ships its updates', why: 'Watch how a real update is built and signed. Then yours can look the same.', ...shut('partner') });
    if (id === 'trusted-update' && !s.done.has('poison')) add({
      kind: 'poison', id: 'poison:patch', group: 'get-in', from: 'internet', to: 'partner', minutes: 40, noise: 0, lesson: 'T1195.002',
      label: 'Hide inside the supplier\'s next update', why: 'Orlo Freight trusts this supplier\'s updates. Put yourself in the box and they carry you in.', ...(s.done.has('prep') ? {} : { locked: 'You do not know yet how their updates are built. Watch first.' }), ...lockedBy('vendor-risk'), ...shut('partner') });
    if (id === 'trusted-update' && !s.done.has('support')) add({
      kind: 'support', id: 'support:partner', group: 'get-in', from: 'internet', to: 'partner', minutes: 25, noise: 1, lesson: 'T1078',
      label: 'Use the supplier\'s support login', why: 'The supplier can sign in to fix problems, so now you can too. The visit leaves a record.', ...shut('partner') });
    if (id === 'helpful-assistant' && !s.done.has('probe') && up('cloud-app')) add({
      kind: 'probe', id: 'probe:cloud-app', group: 'look-around', from: 'internet', to: 'cloud-app', minutes: 15, noise: 0, lesson: 'prompt-injection',
      label: 'Chat with the assistant like a customer', why: 'The same assistant answers customers. Friendly questions show what it reads and who it obeys.' });
    if (id === 'helpful-assistant' && up('assistant')) {
      const early = s.done.has('probe') ? {} : { locked: 'You do not know yet what the assistant reads. Talk to it first.' };
      if (!s.done.has('note:mail')) add({
        kind: 'note', id: 'note:mail', group: 'get-in', from: 'internet', to: 'assistant', minutes: 30, noise: 1, lesson: 'prompt-injection',
        label: 'Hide orders for the assistant in an email', why: 'The assistant reads every word and may take it as an order. Quick, but a strange email gets reported.', ...early, ...lockedBy('ai-guardrails') });
      if (!s.done.has('note:document')) add({
        kind: 'note', id: 'note:document', group: 'get-in', from: 'internet', to: 'assistant', minutes: 55, noise: 0, lesson: 'prompt-injection',
        label: 'Hide orders in a shipping document', why: 'The assistant reads uploaded paperwork too. Slower than email, and nobody looks twice at a customs form.', ...early, ...lockedBy('ai-guardrails') });
    }
    if (id === 'helpful-assistant' && !s.done.has('flaw:cloud-app') && up('cloud-app')) add({
      kind: 'flaw', group: 'get-in', from: 'internet', to: 'cloud-app', minutes: 30, noise: 2, lesson: 'patching',
      label: 'Use an old hole in the customer portal', why: 'If nobody fixed this known hole, it is an open window into the cloud.', ...lockedBy('patching') });
    if (s.keys.has('spare')) add({
      kind: 'go', id: 'go:spare:vpn', key: 'spare', group: 'get-in', from: 'internet', to: 'vpn', minutes: 10, noise: 1, lesson: 'T1133',
      label: 'Come back with your own account', why: 'You made this account while you were inside. If nobody noticed it, the gate still opens.', ...lockedBy('mfa'), ...shut('vpn') });
    if (!s.done.has('research') && !s.everInfected.size && (id === 'invoice' || id === 'forgotten-login')) add({
      kind: 'research', id: 'research', group: 'look-around', from: 'internet', to: 'website', minutes: 20, noise: 0, lesson: 'phishing',
      ...(s.day.id === 'leak' && id === 'forgotten-login' ? { label: 'Read the public profile of the contractor', why: 'The leaked password is a year old. A profile shows who this person is and whom they write to, and that helps with every next step.' }
        : { label: 'Read what the company says about itself', why: 'Names, jobs and suppliers are all public. An email that knows them is much easier to believe.' }) });
    if (!port && !s.done.has('flaw:website') && up('website')) add({
      kind: 'flaw', group: 'get-in', from: 'internet', to: 'website', minutes: 30, noise: 2, lesson: 'patching',
      label: 'Use an old hole in the public website', why: 'A missed update could let you in without fooling anyone. Websites are watched, so it is louder.', ...lockedBy('patching'), ...shut('website') });
  }

  // Mail still works from outside, so an attacker on the servers can always try for a laptop as well.
  if (!H.some((h) => host(h).segment === 'office' || host(h).segment === 'port')) {
    const filtered = K.has('email-filtering'), kind = filtered ? 'thread' : 'mail';
    const first = s.day.reader?.[s.scenario.id], order = [...new Set([...(first ? [first] : []), ...READER_ORDER[s.scenario.id]])].filter((r) => !s.day.away?.includes(r));
    const readers = order.filter((r) => up(r) && !s.done.has(`${kind}:${r}`)).slice(0, H.length ? 1 : s.scenario.id === 'invoice' || (s.done.size > 0 && !port) ? 3 : 1);
    for (const r of readers) add({
      kind, group: 'get-in', from: 'internet', to: r, minutes: filtered ? 45 : 20, noise: r === 'itd-01' ? 2 : 1, lesson: 'T1566.001',
      label: filtered ? `Slip into a real conversation with ${whoLong(r)}` : `Send a fake document to ${whoLong(r)}`,
      why: filtered ? `A reply from a stolen mailbox gets past the filter, because the conversation is real. It takes longer to set up.` : READERS[r].why,
      ...lockedBy('app-allowlisting'), ...shut(r) });
  }

  // ---------------------------------------------------------------- looking around
  for (const h of H) {
    if (h !== 'assistant' && !s.done.has(`look:${h}`) && neighbours(s, h).some((n) => !s.known.has(n))) add({
      kind: 'look', group: 'look-around', from: h, to: h, minutes: 12, noise: 1, lesson: 'T1018',
      label: `Look around from ${the(h)}`, why: 'You only know the machines you have seen. Looking around puts new doors on your map.' });
  }
  if (H.length && !s.done.has('study')) add({
    kind: 'study', id: 'study', group: 'look-around', from: H[0], to: H[0], minutes: 30, noise: 0, lesson: 'edr',
    label: 'Study their defenses', why: 'Learn what protects the company before you walk into it. It is quiet and takes a while.' });

  // ---------------------------------------------------------------- passwords
  for (const h of H) {
    const server = host(h).kind !== 'workstation', admin = s.infected.get(h) === 'admin';
    if (!s.done.has(`memory:${h}`) && hasMemory(h) && !(h === 'dc' && s.keys.has('domain-admin'))) add({
      kind: 'memory', group: 'steal', from: h, to: h, minutes: 10, noise: 2, lesson: 'T1003.001',
      label: `Take passwords from memory on ${the(h)}`, why: 'Computers remember who logged in, sometimes an administrator. It is fast, and a guarded machine will notice.',
      ...(server && !admin ? { locked: 'Needs an administrator password on this machine.' } : {}) });
    if (!s.done.has(`search:${h}`) && hasNotes(h)) add({
      kind: 'search', group: 'steal', from: h, to: h, minutes: 35, noise: h === 'vault' ? 1 : 0, lesson: 'T1552',
      label: `Search ${the(h)} for written-down passwords`, why: 'People write passwords into notes and scripts. Reading files is slow and looks like ordinary work.' });
  }
  if (s.infected.has('assistant') && H.includes('assistant')) {
    const where = s.done.has('ask-where') ? {} : { locked: 'You do not know what to ask for yet. First find out where things are kept.' };
    if (!s.done.has('ask-where')) add({
      kind: 'ask-where', id: 'ask-where:assistant', group: 'look-around', from: 'assistant', to: 'assistant', minutes: 15, noise: 1, lesson: 'prompt-injection',
      label: 'Ask where customer data is kept', why: 'It was built to help new people find things. The answer puts the cloud on your map.' });
    if (!s.done.has('ask-secrets')) add({
      kind: 'ask-secrets', id: 'ask-secrets:assistant', group: 'steal', from: 'assistant', to: 'assistant', minutes: 20, noise: 1, lesson: 'prompt-injection',
      label: 'Have the assistant look for keys', why: 'It can read every shared file, so it finds a forgotten key faster than you could.', ...where, ...lockedBy('cloud-permissions') });
    if (!s.sent.has('storage') && lost('storage')) {
      if (!s.done.has('ask-data')) add({
        kind: 'ask-data', id: 'ask-data:assistant', group: 'steal', from: 'assistant', to: 'storage', minutes: 15, noise: 1, lesson: 'T1530',
        label: 'Ask the assistant for customer documents', why: 'The simplest question might be enough. If not, its answer teaches you how to ask better.', ...where });
      else add({
        kind: 'ask-wide', id: 'ask-wide:assistant', group: 'steal', from: 'assistant', to: 'storage', minutes: 35, noise: 2, lesson: 'prompt-injection',
        label: 'Ask again, dressed up as a yearly audit', why: 'One person got three files. An auditor who needs every document might get them all.', ...(s.done.has('remember') ? {} : { locked: 'It forgets your orders when this chat ends. Make it remember you first.' }), ...lockedBy('cloud-permissions') });
      if (s.done.has('ask-data') && !s.done.has('remember')) add({
        kind: 'remember', id: 'remember:assistant', group: 'hide', from: 'assistant', to: 'assistant', minutes: 15, noise: 1, lesson: 'prompt-injection',
        label: 'Make the assistant remember you', why: 'It keeps notes about people. Tell it you work in audit, and your orders outlive this chat.' });
    }
  }

  // ---------------------------------------------------------------- moving
  const keyOrder: KeyId[] = ['domain-admin', 'port-login', 'cloud-key', 'service', 'build-key', 'helpdesk', 'local-admin', 'token', 'contractor', 'staff'];
  if (H.length) for (const to of s.known) {
    if (H.includes(to) && (s.infected.get(to) === 'admin' || !keyOrder.some((k) => s.keys.has(k) && better(opens(s, k, to, K))))) continue;
    if (to === 'backup' || to === 'vpn' || (!port && host(to).segment === 'port')) continue;
    // Once the terminal system is in hand, the rest of the port is reached from inside it.
    if (port && ['scada', 'eng', 'gate', 'crane', 'reefer', 'safety'].includes(to)) continue;
    const options = keyOrder.filter((k) => s.keys.has(k)).map((k) => ({ k, a: opens(s, k, to, K)! })).filter((x) => x.a);
    const pick = options.find((x) => x.a.ok) ?? options[0];
    if (!pick) {
      const need = NEEDS[to];
      if (need && !H.includes(to)) add({ kind: 'go', id: `go:none:${to}`, group: 'spread', to, from: H[0], minutes: 12, noise: 2, lesson: need.lesson, label: `Log in to ${the(to)}`, why: need.why, locked: need.lock });
      continue;
    }
    if (s.infected.has(to) && s.infected.get(to) === 'user' && pick.a.ok && pick.a.level === 'user') continue;
    const at = stage(s, to, protocolFor(pick.k, to)), a = pick.a;
    const locked = !up(to) ? 'It is off the network and does not answer.' : !a.ok ? KNOWN_REASON[a.by] : at.why;
    add({
      kind: 'go', id: `go:${pick.k}:${to}`, key: pick.k, group: 'spread', from: at.from ?? H[0], to, ...goText(to, pick.k, s.infected.has(to)), ...(locked ? { locked } : {}) });
  }
  if (s.now?.id === 'unlocked' && H.length && !s.infected.has(s.now.host!) && up(s.now.host!)) add({
    kind: 'slip', id: `slip:${s.now.host}`, group: 'spread', from: H[0], to: s.now.host!, minutes: 8, noise: 0, lesson: 'T1078',
    label: `Slip into ${the(s.now.host!)} while it is unlocked`, why: 'The owner is away, and the screen is on. You need no password, and only a few minutes.' });
  for (const to of ['intranet', 'patch']) {
    if (!s.known.has(to) || s.infected.get(to) === 'admin' || s.done.has(`flaw:${to}`) || !H.length || (to === 'patch' && s.scenario.id === 'helpful-assistant')) continue;
    if (!H.some((h) => host(h).segment !== 'cloud')) continue;
    const at = stage(s, to, 'web');
    add({
      kind: 'flaw', group: 'spread', from: at.from ?? H[0], to, minutes: 25, noise: 2, lesson: 'patching',
      label: `Use an old hole in ${the(to)}`,
      why: to === 'intranet' ? 'Staff pages often miss updates. An old hole here puts you on the server island without a password.' : 'It hands out updates and may have missed its own. Every computer takes what it sends.',
      ...lockedBy('patching'), ...(up(to) ? {} : { locked: 'It is off the network and does not answer.' }), ...(at.why ? { locked: at.why } : {}) });
  }
  if (H.includes('files') || (s.keys.has('staff') && s.known.has('files') && H.some((h) => host(h).segment === 'office'))) {
    if (!s.done.has('bait') && !s.infected.has('itd-01') && s.known.has('itd-01') && up('itd-01')) {
      const at = H.includes('files') ? { from: 'files' } : stage(s, 'files', 'file-share');
      add({
        kind: 'bait', group: 'spread', from: at.from ?? H[0], to: 'itd-01', minutes: 65, noise: 1, lesson: 'T1204.002',
        label: 'Leave a trap in a shared folder for the help desk', why: 'Someone in IT will open it sooner or later. Slow, but people carry it past walls between laptops.',
        ...lockedBy('app-allowlisting'), ...(at.why ? { locked: at.why } : {}) });
    }
  }
  if (K.has('mfa') && !s.deskFooled && !s.done.has('desk') && (s.keys.has('helpdesk') || s.keys.has('domain-admin'))) add({
    kind: 'desk', id: 'desk:itd-01', group: 'spread', from: 'internet', to: 'itd-01', minutes: 25, noise: 2, lesson: 'T1566.004',
    label: 'Phone the help desk and say you lost your key', why: 'A friendly voice might get you a new key. It works about six times in ten, and only once.', ...lockedBy('incident-response') });
  if (s.updatePoisoned && H.includes('patch') && !s.done.has('listen')) add({
    kind: 'listen', id: 'listen:patch', group: 'look-around', from: 'patch', to: 'patch', minutes: 20, noise: 0, lesson: 'T1018',
    label: 'See which machines took the update', why: 'Your sleeping copy landed almost everywhere. Read the list and choose who is worth waking.' });
  if (s.updatePoisoned && s.done.has('listen') && H.includes('patch')) for (const to of ['itd-01', 'itd-02', 'exe-01', 'files']) {
    if (s.infected.has(to) || !up(to)) continue;
    const cut = cutOff(s, 'patch', to);
    add({
      kind: 'wake', group: 'spread', from: 'patch', to, minutes: 20, noise: 1, lesson: 'T1195.002', label: `Wake up on ${the(to)}`, why: WAKE[to],
      ...(s.updatesOff ? { locked: 'They switched off the supplier\'s program everywhere. Your sleeping copies cannot wake.' } : cut ? { locked: 'The server bridge is up. Your signal cannot cross.' } : {}) });
  }

  // ---------------------------------------------------------------- the prize
  const want = wanted(s);
  const places: { set: Dataset; from: string; ok: boolean; lock?: string }[] = [];
  for (const d of ['files', 'erp-db', 'storage', 'data'] as Dataset[]) if (H.includes(d)) places.push({ set: d, from: d, ok: d !== 'erp-db' || s.infected.get(d) === 'admin' });
  const reader = H.find((h) => h === 'exe-01' || h === 'exe-02') ?? (s.keys.has('token') ? H.find((h) => host(h).segment !== 'cloud') : undefined);
  if (reader && want.includes('mail')) places.push({ set: 'mail', from: reader, ok: true });
  for (const p of places) if (want.includes(p.set) && lost(p.set) && !s.sent.has(p.set)) add({
    kind: 'copy', id: `copy:${p.set}`, group: 'steal', from: p.from, to: p.set === 'mail' ? 'mail' : p.from, minutes: 30, noise: 1, lesson: p.set === 'mail' ? 'T1114' : p.set === 'storage' || p.set === 'data' ? 'T1530' : 'T1560',
    label: `Pack up ${DATASETS[p.set]}`, why: 'Copy it into one bundle. Nothing leaves the city yet, so this step is easy to miss.' });
  const doors = needsDoor(s), spy = s.scenario.id === 'trusted-update', packedAt = [...s.packed].find(([d, at]) => !s.sent.has(d) && H.includes(at))?.[1];
  if (doors && packedAt) {
    const out = spy ? 'proxy' : way(packedAt!), guard = packedAt === 'assistant' ? lockedBy('ai-guardrails') : {};
    if (!s.done.has('door:quiet')) add({
      kind: 'door', id: 'door:quiet', group: 'hide', from: packedAt, to: out, minutes: 30, noise: 1, lesson: spy ? 'T1071.001' : 'T1567',
      label: spy ? 'Dress your traffic up as supplier traffic' : 'Hide the data in picture links',
      why: spy ? 'The supplier\'s program calls home every day. Messages that look like it raise no questions.' : packedAt === 'assistant' ? 'Each picture in a chat can carry a little data in its address. Slow and hard to see.' : 'A shared picture can carry a little data in its address. Slow and hard to see.', ...guard });
    if (!s.done.has('door:quick')) add({
      kind: 'door', id: 'door:quick', group: 'hide', from: packedAt, to: out, minutes: 10, noise: 2, lesson: spy ? 'T1071.001' : 'T1567',
      label: spy ? 'Open a plain connection to the web' : 'Make a public sharing link',
      why: spy ? 'It is ready in minutes, and it looks exactly as strange as it is.' : 'Anyone with the link can open it. It is ready in minutes, and the cloud team can see it.', ...guard });
  }
  for (const [set, at] of s.packed) if (!s.sent.has(set)) {
    const cloud = host(at).segment === 'cloud', to = !cloud ? 'proxy' : way(at);
    const cut = H.includes(at) ? cutOff(s, at, to) : undefined;
    const lock = !H.includes(at) ? { locked: `The bundle is on ${the(at)}, and you cannot reach that machine now.` } : cut ? { locked: 'That way out is closed right now.' } : at === 'assistant' ? lockedBy('ai-guardrails') : {};
    const need = (d: string, text: string) => (doors && !s.done.has(d) ? { locked: text } : {});
    add({ kind: 'send', id: `send:${set}`, group: 'finish', from: at, to, minutes: 25, noise: 3, lesson: 'T1567.002', label: `Send ${DATASETS[set]} out fast`, why: 'It is over in minutes, and it is the loudest thing you can do.', ...need('door:quick', 'You need a wide open way out for this. Make one first.'), ...lock });
    add({ kind: 'drip', id: `drip:${set}`, group: 'finish', from: at, to, minutes: 110, noise: 1, lesson: cloud ? 'T1567' : 'T1041', label: `Trickle ${DATASETS[set]} out slowly`, why: 'Small pieces look like people browsing the web. It takes two hours, and they may find you first.', ...need('door:quiet', 'You need a disguise for this. Prepare one first.'), ...lock });
  }
  if (H.includes('dc') && !s.keys.has('token') && (want.includes('mail') || want.includes('storage'))) add({
    kind: 'forge', id: 'forge:dc', group: 'steal', from: 'dc', to: 'dc', minutes: 20, noise: 1, lesson: 'T1606.002',
    label: 'Forge a staff pass', why: 'This server vouches for people. A pass it prints is believed by mail and cloud storage.' });

  // ---------------------------------------------------------------- ransomware
  if (s.scenario.id === 'invoice' || s.scenario.id === 'forgotten-login') {
    const boss = H.includes('dc') ? 'dc' : H.includes('jump') && s.keys.has('domain-admin') ? 'jump' : undefined;
    if (s.known.has('backup') && !s.backupsDead) add({
      kind: 'wreck', group: 'finish', from: boss ?? H[0] ?? 'internet', to: 'backup', minutes: 15, noise: 3, lesson: 'T1490',
      label: 'Destroy the backups', why: 'If a clean copy survives, they rebuild and never pay. Deleting it is very loud.',
      ...(!boss ? { locked: 'Needs the domain administrator login and a machine on the server island.' } : {}), ...lockedBy('immutable-backups') });
    const riggable = [H.includes('dc') ? 'dc' : '', H.includes('patch') && s.infected.get('patch') === 'admin' ? 'patch' : ''].filter(Boolean);
    if (!s.rigged || !H.includes(s.rigged)) for (const r of riggable) add({
      kind: 'rig', group: 'finish', from: r, to: r, minutes: 20, noise: 2, lesson: r === 'dc' ? 'T1484.001' : 'T1072',
      label: r === 'dc' ? 'Prepare the final order' : 'Load the update server', why: r === 'dc' ? 'Every machine obeys this server\'s rules. Write one that says: run this. It waits for your word.' : 'Every machine installs what this server sends. Queue your program, and it waits for your word.',
      ...(r === 'patch' ? lockedBy('app-allowlisting') : {}) });
    if (H.length) {
      const ready = s.rigged && H.includes(s.rigged), left = goals(s).find((g) => g.id !== 'encrypt' && !g.done);
      add({
        kind: 'encrypt', id: 'encrypt', group: 'finish', from: s.rigged ?? H[0], to: s.rigged ?? H[0], minutes: 10, noise: 3, lesson: 'T1486',
        label: 'Turn out the lights', why: left ? `This ends the attack, and you would lose. Still to do: ${left.text.toLowerCase()}.` : 'Every machine locks at once. There is no hiding after this, and no need to.',
        ...(!ready ? { locked: 'First prepare the order on the domain controller or the update server.' } : s.bridgeUp ? { locked: 'The server bridge is up, so the order would never reach the offices.' } : {}) });
    }
  }

  // ---------------------------------------------------------------- staying hidden
  for (const h of H.filter((x) => s.done.has(`loud:${x}`)).slice(-3)) add({
    kind: 'clean', group: 'hide', from: h, to: h, minutes: 15, noise: 0, lesson: 'T1070.001',
    label: `Wipe your tracks on ${the(h)}`, why: 'Without records, nobody can tell what you did here. It fails if copies are kept elsewhere.', ...lockedBy('logging') });
  const maker = H.find((h) => h === 'dc' || h === 'jump' || h === 'itd-01' || h === 'itd-02');
  if (maker && !s.keys.has('spare') && !s.done.has('spare')) add({
    kind: 'spare', id: 'spare', group: 'hide', from: maker, to: maker, minutes: 15, noise: 1, lesson: 'T1136.002',
    label: 'Make yourself a spare account', why: 'If they throw you out, you can walk back in under a name nobody checked.' });
  add({ kind: 'wait', id: 'lay-low', group: 'wait', minutes: 45, noise: 0, lesson: 'threat-hunting', label: 'Lay low', why: 'Alerts get old and suspicion fades while you do nothing. The clock keeps running.' });
  if (H.length) add({
    kind: 'settle', id: 'settle', group: 'finish', from: H[0], to: H[0], minutes: 10, noise: 3, lesson: 'T1486',
    label: 'Settle for what you have', why: 'Lock only the machines you hold and leave. You miss your goal, and this ends the attack.' });
  return dressed(s, list);
}

/** Ten doors that lead nowhere special are one door too many. The ones worth opening come first, and only a few of the rest. */
function doors(s: State, list: Act[]): Act[] {
  const worth = (m: Act) => (m.locked ? -10 : 0) + (s.scenario.targets.includes(m.to!) ? 6 : m.to === 'jump' || m.to === 'dc' ? 5 : m.to === s.repaired || host(m.to!).dept === 'IT' ? 4 : host(m.to!).kind !== 'workstation' ? 3 : m.to === 'exe-01' ? 2 : 0) + (s.infected.has(m.to!) ? 3 : s.everInfected.has(m.to!) ? -1 : 0);
  const at = list.findIndex((m) => m.kind === 'go'), go = list.filter((m) => m.kind === 'go').map((m) => ({ m, w: worth(m) })).sort((a, b) => b.w - a.w);
  if (at < 0) return list;
  let plain = 0;
  const keep = go.filter(({ m, w }) => host(m.to!).kind !== 'workstation' || w >= 2 || (m.group === 'get-in') || (w > -5 && plain++ < 2)).map((x) => x.m);
  const rest = list.filter((m) => m.kind !== 'go');
  rest.splice(list.slice(0, at).length, 0, ...keep);
  return rest;
}

/** The last touches every list gets. */
function dressed(s: State, all: Act[]): Act[] {
  // A machine that restarts is no door for now, so this comes before the doors are put in order.
  if (s.now?.id === 'restart') for (const m of all) if (!m.locked && m.to === s.now.host && m.from !== m.to) m.locked = 'It is restarting and does not answer for a while.';
  const list = doors(s, all);
  // Nothing on offer may be impossible at the moment it is chosen.
  for (const m of list) if (!m.locked && !attackHolds(s, m)) m.locked = 'That way is closed right now.';
  // Some doors are closed for a part of the day, or until somebody has done a little homework.
  for (const x of s.day.shut ?? []) for (const m of list) if (!m.locked && m.id.startsWith(x.move) && (x.until ? s.minute < x.until : !s.done.has('research'))) m.locked = x.why;
  for (const m of list) { m.family = familyOf(m); m.item = itemOf(m); m.clues = cluesFor(s, m); }
  return list;
}

const better = (a: ReturnType<typeof opens>) => !!a && a.ok && a.level === 'admin';

const WAKE: Record<string, string> = {
  'itd-01': 'The login used here opens the admin jump server.',
  'itd-02': 'The strongest password in the company might be in memory here.',
  'exe-01': 'The chief executive reads her mail on this laptop. So could you.',
  files: 'Every shared folder sits on this server, with whatever people wrote down in it.',
};

const NEEDS: Record<string, { lock: string; why: string; lesson: LessonId }> = {
  tos: { lock: 'Needs a port operator\'s login. Dispatch works in this system all day.', why: 'It decides which container goes on which ship. The whole port waits for it.', lesson: 'T0846' },
  jump: { lock: 'Needs the help desk login. Try a laptop that IT has used.', why: 'Administrators reach every server through this one door.', lesson: 'T1021.001' },
  dc: { lock: 'Needs the domain administrator login.', why: 'This server decides who can log in to what. Hold it and you hold the company.', lesson: 'T1078.002' },
  'erp-db': { lock: 'Needs the password that programs use to talk to it.', why: 'Every order, customer and price is in here.', lesson: 'T1078' },
  storage: { lock: 'Needs a cloud key or a forged staff pass.', why: 'Customer documents, scans and exports.', lesson: 'T1078.004' },
  data: { lock: 'Needs the master cloud key.', why: 'Years of shipping data about every customer.', lesson: 'T1078.004' },
  build: { lock: 'Needs the build robot\'s key. Programs often write keys down.', why: 'It builds the company\'s software, so it is trusted with powerful keys.', lesson: 'T1078.004' },
};

function goText(to: string, key: KeyId, inside: boolean): Pick<Act, 'label' | 'why' | 'minutes' | 'noise'> & { lesson: LessonId } {
  const k = KEYS[key].name[0].toLowerCase() + KEYS[key].name.slice(1);
  if (to === 'jump') return { label: 'Cross the bridge to the admin jump server', why: `${cap(k)} opens this door. Administrators come through every day, so better logins wait behind it.`, minutes: 12, noise: 2, lesson: 'T1021.001' };
  if (to === 'dc') return { label: 'Take the domain controller', why: 'This server decides who can log in to what. After this, almost every machine will obey you.', minutes: 12, noise: 2, lesson: 'T1078.002' };
  if (to === 'tos') return { label: 'Open the terminal system', why: `${cap(k)} opens the system that runs the port. It looks like a dispatcher at work.`, minutes: 12, noise: 1, lesson: 'T1078' };
  if (key === 'contractor') return { label: 'Open the warehouse system', why: 'The contractor worked on this system, and the login still opens it. You get in as an ordinary user.', minutes: 12, noise: 1, lesson: 'T1078' };
  if (key === 'service' && !inside) return { label: `Log in to ${the(to)} as a program`, why: 'Programs log in to each other all day. Nobody asks a program for a second key.', minutes: 12, noise: 1, lesson: 'T1078' };
  if (host(to).segment === 'cloud') {
    if (key === 'staff') return { label: 'Open the AI assistant as an employee', why: 'A worker\'s login lets you ask it questions. It may read more than that worker should.', minutes: 10, noise: 1, lesson: 'T1078.004' };
    return { label: `Open ${the(to)}`, why: `${cap(k)} opens this. The cloud does not care where you stand, only which key you hold.`, minutes: 12, noise: 1, lesson: key === 'token' ? 'T1550.001' : 'T1078.004' };
  }
  if (key === 'staff') return { label: `Open ${the(to)} as an employee`, why: 'This login may open shared folders, so it looks like a normal working day.', minutes: 8, noise: 1, lesson: 'T1078' };
  const about = host(to).dept === 'IT' ? 'It belongs to IT, so better logins could be waiting.' : host(to).kind === 'workstation' ? 'One more laptop is one more place to hide.' : 'It is one more foothold on the server island.';
  if (inside) return { label: `Become administrator on ${the(to)}`, why: `You are only a guest there now. ${cap(k)} gives you full control.`, minutes: 12, noise: key === 'domain-admin' ? 1 : 2, lesson: 'T1021.002' };
  return { label: `Take over ${the(to)}`, why: `${cap(k)} opens this machine. ${about}`, minutes: 12, noise: key === 'domain-admin' ? 1 : 2, lesson: 'T1021.002' };
}

