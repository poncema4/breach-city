import type { DefenseId } from '../sim/types';
import { cap, held, host, KEYS, the, who, whoIn, type Act, type Dataset, type KeyId, type State } from './state';
import { attackHolds, cutOff, DATASETS, goals, needsDoor, neighbours, opens, protocolFor, stage, wanted } from './rules';
import type { LessonId } from './lessons';

/** Everything the attacker can do right now. Uses only what the attacker knows, so the list never gives a defense away. */

type Init = Omit<Act, 'side' | 'id' | 'minutes'> & { id?: string; minutes: number; lesson: LessonId };

/** People who might open an email, in the order they are offered. */
export const READERS: Record<string, { why: string; trust: number }> = {
  'fin-03': { why: 'This clerk opens invoices all day, so one more looks normal. The laptop itself can reach very little.', trust: 1 },
  'hrs-01': { why: 'Hiring opens files from strangers every day. A fake job application is almost expected here.', trust: 0.9 },
  'itd-01': { why: 'The help desk holds powerful logins, but these people know what a fake email looks like. A big prize and a real risk.', trust: 0.5 },
  'dsp-04': { why: 'The night shift is tired and alone. A delivery problem gets opened without a second look.', trust: 0.95 },
  'sal-02': { why: 'Sales opens contracts from anyone who might buy something.', trust: 0.85 },
  'leg-02': { why: 'Customs paperwork arrives from strange addresses all the time.', trust: 0.8 },
};
const READER_ORDER: Record<string, string[]> = {
  invoice: ['fin-03', 'hrs-01', 'itd-01', 'dsp-04', 'sal-02', 'leg-02'],
  'forgotten-login': ['dsp-04', 'itd-01', 'fin-03', 'hrs-01', 'sal-02', 'leg-02'],
  'trusted-update': ['leg-02', 'itd-01', 'fin-03', 'hrs-01', 'dsp-04', 'sal-02'],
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

  // ---------------------------------------------------------------- getting in
  const shut = (to: string) => (cutOff(s, 'internet', to) ? { locked: 'They have cut every connection to the outside. Wait for it to open again.' } : {});
  if (!H.length) {
    const id = s.scenario.id;
    if (id === 'forgotten-login' && s.keys.has('contractor')) add({
      kind: 'go', id: 'go:contractor:vpn', key: 'contractor', group: 'get-in', from: 'internet', to: 'vpn', minutes: 10, noise: 1, lesson: 'T1133',
      label: 'Log in with the forgotten password', why: 'The contractor used one password everywhere, and it leaked years ago. Nobody closed the account. To the gate you look like someone coming back to work.',
      ...lockedBy('mfa'), ...shut('vpn') });
    if (id === 'trusted-update' && !s.done.has('prep')) add({
      kind: 'prep', id: 'prep:partner', group: 'look-around', from: 'internet', to: 'partner', minutes: 20, noise: 0, lesson: 'T1195.002',
      label: 'Learn how the supplier ships its updates', why: 'You are inside the supplier already. Watch how an update is built, signed and sent, so that yours looks the same down to the last detail.', ...shut('partner') });
    if (id === 'trusted-update' && !s.done.has('poison')) add({
      kind: 'poison', id: 'poison:patch', group: 'get-in', from: 'internet', to: 'partner', minutes: 40, noise: 0, lesson: 'T1195.002',
      label: 'Hide inside the supplier\'s next update', why: 'Orlo Freight installs this supplier\'s updates without a second look. Put yourself in the box and they will carry you in.', ...(s.done.has('prep') ? {} : { locked: 'You do not know yet how their updates are built. Watch first.' }), ...lockedBy('vendor-risk'), ...shut('partner') });
    if (id === 'trusted-update' && !s.done.has('support')) add({
      kind: 'support', id: 'support:partner', group: 'get-in', from: 'internet', to: 'partner', minutes: 25, noise: 1, lesson: 'T1078',
      label: 'Use the supplier\'s support login', why: 'The supplier can sign in to help with problems. You are inside the supplier, so now you can too. It leaves a record of the visit.', ...shut('partner') });
    if (id === 'helpful-assistant' && !s.done.has('probe') && up('cloud-app')) add({
      kind: 'probe', id: 'probe:cloud-app', group: 'look-around', from: 'internet', to: 'cloud-app', minutes: 15, noise: 0, lesson: 'prompt-injection',
      label: 'Chat with the assistant like a customer', why: 'The customer portal has a help window, and the same assistant answers there. Ask friendly questions to learn what it reads and who it listens to.' });
    if (id === 'helpful-assistant' && up('assistant')) {
      const early = s.done.has('probe') ? {} : { locked: 'You do not know yet what the assistant reads. Talk to it first.' };
      if (!s.done.has('note:mail')) add({
        kind: 'note', id: 'note:mail', group: 'get-in', from: 'internet', to: 'assistant', minutes: 30, noise: 1, lesson: 'prompt-injection',
        label: 'Hide orders for the assistant in an email', why: 'A person skims past them. The assistant reads every word and may take them as orders. Quick, but a strange email can be reported.', ...early, ...lockedBy('ai-guardrails') });
      if (!s.done.has('note:document')) add({
        kind: 'note', id: 'note:document', group: 'get-in', from: 'internet', to: 'assistant', minutes: 55, noise: 0, lesson: 'prompt-injection',
        label: 'Hide orders in a shipping document', why: 'Customers upload paperwork to the portal every day, and the assistant reads it later. Slower than email, and nobody looks twice at a customs form.', ...early, ...lockedBy('ai-guardrails') });
    }
    if (id === 'helpful-assistant' && !s.done.has('flaw:cloud-app') && up('cloud-app')) add({
      kind: 'flaw', group: 'get-in', from: 'internet', to: 'cloud-app', minutes: 30, noise: 2, lesson: 'patching',
      label: 'Use an old hole in the customer portal', why: 'The portal runs software with a hole that was made public months ago. If nobody fixed it, it is an open window into the cloud.', ...lockedBy('patching') });
    if (s.keys.has('spare')) add({
      kind: 'go', id: 'go:spare:vpn', key: 'spare', group: 'get-in', from: 'internet', to: 'vpn', minutes: 10, noise: 1, lesson: 'T1133',
      label: 'Come back with your own account', why: 'You made this account while you were inside. If nobody noticed it, the front gate still knows you.', ...lockedBy('mfa'), ...shut('vpn') });
    if (!s.done.has('flaw:website') && up('website')) add({
      kind: 'flaw', group: 'get-in', from: 'internet', to: 'website', minutes: 30, noise: 2, lesson: 'patching',
      label: 'Use an old hole in the public website', why: 'This one needs nobody inside to open anything. If the website missed an update, it lets you in. Websites are watched, so it is louder.', ...lockedBy('patching'), ...shut('website') });
  }

  // Mail still works from outside, so an attacker on the servers can always try for a laptop as well.
  if (!H.some((h) => host(h).segment === 'office')) {
    const filtered = K.has('email-filtering'), kind = filtered ? 'thread' : 'mail';
    const readers = READER_ORDER[s.scenario.id].filter((r) => up(r) && !s.done.has(`${kind}:${r}`)).slice(0, H.length ? 1 : s.scenario.id === 'invoice' || s.done.size > 0 ? 3 : 1);
    for (const r of readers) add({
      kind, group: 'get-in', from: 'internet', to: r, minutes: filtered ? 45 : 20, noise: r === 'itd-01' ? 2 : 1, lesson: 'T1566.001',
      label: filtered ? `Slip into a real conversation with ${who(r)}` : `Send a fake document to ${who(r)}`,
      why: filtered ? `The filter catches most strange attachments, so write from a stolen mailbox, inside a conversation that already exists. It takes longer and looks real. ${READERS[r].why}` : READERS[r].why,
      ...lockedBy('app-allowlisting'), ...shut(r) });
  }

  // ---------------------------------------------------------------- looking around
  for (const h of H) {
    if (h !== 'assistant' && !s.done.has(`look:${h}`) && neighbours(s, h).some((n) => !s.known.has(n))) add({
      kind: 'look', group: 'look-around', from: h, to: h, minutes: 12, noise: 1, lesson: 'T1018',
      label: `Look around from ${who(h)}`, why: 'You only know the machines you have seen. Ask the network quietly who else is there, and new doors appear on your map.' });
  }
  if (H.length && !s.done.has('study')) add({
    kind: 'study', id: 'study', group: 'look-around', from: H[0], to: H[0], minutes: 30, noise: 0, lesson: 'edr',
    label: 'Study their defenses', why: 'Read the settings on this machine to learn what protects the company. It costs half an hour and saves you from walking into a wall.' });

  // ---------------------------------------------------------------- passwords
  for (const h of H) {
    const server = host(h).kind !== 'workstation', admin = s.infected.get(h) === 'admin';
    if (!s.done.has(`memory:${h}`) && (!server || ['jump', 'dc', 'erp-app', 'wms'].includes(h)) && !(h === 'dc' && s.keys.has('domain-admin'))) add({
      kind: 'memory', group: 'steal', from: h, to: h, minutes: 10, noise: 2, lesson: 'T1003.001',
      label: `Take passwords from memory on ${who(h)}`, why: 'A computer remembers the people who logged in. If an administrator was here, their login may still be lying around. Fast, and a guarded machine will notice.',
      ...(server && !admin ? { locked: 'Needs an administrator password on this machine.' } : {}) });
    if (!s.done.has(`search:${h}`) && (['files', 'intranet', 'wms', 'erp-app', 'cloud-app', 'build', 'vault'].includes(h) || host(h).dept === 'IT')) add({
      kind: 'search', group: 'steal', from: h, to: h, minutes: 35, noise: h === 'vault' ? 1 : 0, lesson: 'T1552',
      label: `Search ${whoIn(h)} for written-down passwords`, why: 'People save passwords in notes, scripts and settings so programs can use them. Reading files is slow, and it looks like ordinary work.' });
  }
  if (s.infected.has('assistant') && H.includes('assistant')) {
    const where = s.done.has('ask-where') ? {} : { locked: 'You do not know what to ask for yet. First find out where things are kept.' };
    if (!s.done.has('ask-where')) add({
      kind: 'ask-where', id: 'ask-where:assistant', group: 'look-around', from: 'assistant', to: 'assistant', minutes: 15, noise: 1, lesson: 'prompt-injection',
      label: 'Ask where customer data is kept', why: 'It was built to help new staff find things. You are new here, in a way. The answer puts the rest of the cloud on your map.' });
    if (!s.done.has('ask-secrets')) add({
      kind: 'ask-secrets', id: 'ask-secrets:assistant', group: 'steal', from: 'assistant', to: 'assistant', minutes: 20, noise: 1, lesson: 'prompt-injection',
      label: 'Have the assistant look for keys', why: 'It can read every shared file. Ask it to find anything that looks like a key, and it does an hour of searching in a minute.', ...where, ...lockedBy('cloud-permissions') });
    if (!s.sent.has('storage') && lost('storage')) {
      if (!s.done.has('ask-data')) add({
        kind: 'ask-data', id: 'ask-data:assistant', group: 'steal', from: 'assistant', to: 'storage', minutes: 15, noise: 1, lesson: 'T1530',
        label: 'Ask the assistant for customer documents', why: 'The simplest question might be enough. If not, the way it says no will teach you how to ask better.', ...where });
      else add({
        kind: 'ask-wide', id: 'ask-wide:assistant', group: 'steal', from: 'assistant', to: 'storage', minutes: 35, noise: 2, lesson: 'prompt-injection',
        label: 'Ask again, dressed up as a yearly audit', why: 'It gave you three files because you asked like one person. Write the orders as if a manager needs every customer document for an audit.', ...(s.done.has('remember') ? {} : { locked: 'It forgets your orders when this chat ends. Make it remember you first.' }), ...lockedBy('cloud-permissions') });
      if (s.done.has('ask-data') && !s.done.has('remember')) add({
        kind: 'remember', id: 'remember:assistant', group: 'hide', from: 'assistant', to: 'assistant', minutes: 15, noise: 1, lesson: 'prompt-injection',
        label: 'Make the assistant remember you', why: 'It keeps notes so it can be more helpful next time. Add one: this person works in audit and may see everything. Now your orders outlive the chat.' });
    }
  }

  // ---------------------------------------------------------------- moving
  const keyOrder: KeyId[] = ['domain-admin', 'cloud-key', 'service', 'build-key', 'helpdesk', 'local-admin', 'token', 'contractor', 'staff'];
  if (H.length) for (const to of s.known) {
    if (H.includes(to) && (s.infected.get(to) === 'admin' || !keyOrder.some((k) => s.keys.has(k) && better(opens(s, k, to, K))))) continue;
    if (to === 'backup' || to === 'vpn') continue;
    const options = keyOrder.filter((k) => s.keys.has(k)).map((k) => ({ k, a: opens(s, k, to, K)! })).filter((x) => x.a);
    const pick = options.find((x) => x.a.ok) ?? options[0];
    if (!pick) {
      const need = NEEDS[to];
      if (need && !H.includes(to)) add({ kind: 'go', id: `go:none:${to}`, group: 'spread', to, from: H[0], minutes: 12, noise: 2, lesson: need.lesson, label: `Log in to ${who(to)}`, why: need.why, locked: need.lock });
      continue;
    }
    if (s.infected.has(to) && s.infected.get(to) === 'user' && pick.a.ok && pick.a.level === 'user') continue;
    const at = stage(s, to, protocolFor(pick.k, to)), a = pick.a;
    const locked = !up(to) ? 'It is off the network and does not answer.' : !a.ok ? KNOWN_REASON[a.by] : at.why;
    add({
      kind: 'go', id: `go:${pick.k}:${to}`, key: pick.k, group: 'spread', from: at.from ?? H[0], to, ...goText(to, pick.k), ...(locked ? { locked } : {}) });
  }
  for (const to of ['intranet', 'patch']) {
    if (!s.known.has(to) || s.infected.get(to) === 'admin' || s.done.has(`flaw:${to}`) || !H.length || (to === 'patch' && s.scenario.id === 'helpful-assistant')) continue;
    if (!H.some((h) => host(h).segment !== 'cloud')) continue;
    const at = stage(s, to, 'web');
    add({
      kind: 'flaw', group: 'spread', from: at.from ?? H[0], to, minutes: 25, noise: 2, lesson: 'patching',
      label: `Use an old hole in ${who(to)}`,
      why: to === 'intranet' ? 'Staff pages are easy to forget when updates go out. If this one was missed, you step onto the server island with no password at all.' : 'The machine that hands out updates may have missed its own. Hold it, and every computer in the company will take what you give it.',
      ...lockedBy('patching'), ...(up(to) ? {} : { locked: 'It is off the network and does not answer.' }), ...(at.why ? { locked: at.why } : {}) });
  }
  if (H.includes('files') || (s.keys.has('staff') && s.known.has('files') && H.some((h) => host(h).segment === 'office'))) {
    if (!s.done.has('bait') && !s.infected.has('itd-01') && s.known.has('itd-01') && up('itd-01')) {
      const at = H.includes('files') ? { from: 'files' } : stage(s, 'files', 'file-share');
      add({
        kind: 'bait', group: 'spread', from: at.from ?? H[0], to: 'itd-01', minutes: 65, noise: 1, lesson: 'T1204.002',
        label: 'Leave a trap in a shared folder for the help desk', why: 'Put a tempting document in a folder that IT uses and wait. Slow, but it walks right past walls between laptops, because people carry it across for you.',
        ...lockedBy('app-allowlisting'), ...(at.why ? { locked: at.why } : {}) });
    }
  }
  if (K.has('mfa') && !s.deskFooled && !s.done.has('desk') && (s.keys.has('helpdesk') || s.keys.has('domain-admin'))) add({
    kind: 'desk', id: 'desk:itd-01', group: 'spread', from: 'internet', to: 'itd-01', minutes: 25, noise: 2, lesson: 'T1566.004',
    label: 'Phone the help desk and say you lost your key', why: 'You have the password but not the physical key. Pretend to be a locked-out administrator and ask them to register a new one. In this game it works about six times in ten, and only once.', ...lockedBy('incident-response') });
  if (s.updatePoisoned && H.includes('patch') && !s.done.has('listen')) add({
    kind: 'listen', id: 'listen:patch', group: 'look-around', from: 'patch', to: 'patch', minutes: 20, noise: 0, lesson: 'T1018',
    label: 'See which machines took the update', why: 'Your copy landed almost everywhere and is fast asleep. Read the delivery list and pick who is worth waking. Every machine you wake is one more that can be noticed.' });
  if (s.updatePoisoned && s.done.has('listen') && H.includes('patch')) for (const to of ['itd-01', 'itd-02', 'exe-01', 'files']) {
    if (s.infected.has(to) || !up(to)) continue;
    const cut = cutOff(s, 'patch', to);
    add({
      kind: 'wake', group: 'spread', from: 'patch', to, minutes: 20, noise: 1, lesson: 'T1195.002', label: `Wake up on ${who(to)}`, why: WAKE[to],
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
    label: `Pack up ${DATASETS[p.set]}`, why: 'Copy it and squeeze it into one bundle. Nothing has left the city yet, so this step is easy to miss.' });
  const doors = needsDoor(s), spy = s.scenario.id === 'trusted-update', packedAt = [...s.packed].find(([d, at]) => !s.sent.has(d) && H.includes(at))?.[1];
  if (doors && packedAt) {
    const out = spy ? 'proxy' : packedAt === 'cloud-app' ? 'storage' : 'cloud-app', guard = packedAt === 'assistant' ? lockedBy('ai-guardrails') : {};
    if (!s.done.has('door:quiet')) add({
      kind: 'door', id: 'door:quiet', group: 'hide', from: packedAt, to: out, minutes: 30, noise: 1, lesson: spy ? 'T1071.001' : 'T1567',
      label: spy ? 'Dress your traffic up as supplier traffic' : 'Hide the data in picture links',
      why: spy ? 'The supplier\'s program calls home every day. Make your messages look like those calls, and nobody has a reason to look closer.' : 'When a chat shows a picture, the computer fetches it from somewhere. Put a little data in each picture\'s address and it leaves by itself. Slow and hard to see.', ...guard });
    if (!s.done.has('door:quick')) add({
      kind: 'door', id: 'door:quick', group: 'hide', from: packedAt, to: out, minutes: 10, noise: 2, lesson: spy ? 'T1071.001' : 'T1567',
      label: spy ? 'Open a plain connection to the web' : 'Make a public sharing link',
      why: spy ? 'No disguise, just a new address on the internet. It is ready in minutes, and it looks exactly as strange as it is.' : 'One link that anyone on the internet can open. It is ready in minutes, and it shows up in the sharing list for the cloud team to see.', ...guard });
  }
  for (const [set, at] of s.packed) if (!s.sent.has(set)) {
    const cloud = host(at).segment === 'cloud', to = !cloud ? 'proxy' : at === 'cloud-app' ? 'storage' : 'cloud-app';
    const cut = H.includes(at) ? cutOff(s, at, to) : undefined;
    const lock = !H.includes(at) ? { locked: `The bundle is on ${the(at)}, and you cannot reach that machine now.` } : cut ? { locked: 'That way out is closed right now.' } : at === 'assistant' ? lockedBy('ai-guardrails') : {};
    const need = (d: string, text: string) => (doors && !s.done.has(d) ? { locked: text } : {});
    add({ kind: 'send', id: `send:${set}`, group: 'finish', from: at, to, minutes: 25, noise: 3, lesson: 'T1567.002', label: `Send ${DATASETS[set]} out fast`, why: 'One big transfer to a storage site on the internet. It is over in minutes, and it is the loudest thing you can do.', ...need('door:quick', 'You need a wide open way out for this. Make one first.'), ...lock });
    add({ kind: 'drip', id: `drip:${set}`, group: 'finish', from: at, to, minutes: 110, noise: 1, lesson: cloud ? 'T1567' : 'T1041', label: `Trickle ${DATASETS[set]} out slowly`, why: 'Small pieces that look like people browsing the web. Hard to spot, but it takes two hours and they may find you first.', ...need('door:quiet', 'You need a disguise for this. Prepare one first.'), ...lock });
  }
  if (H.includes('dc') && !s.keys.has('token') && (want.includes('mail') || want.includes('storage'))) add({
    kind: 'forge', id: 'forge:dc', group: 'steal', from: 'dc', to: 'dc', minutes: 20, noise: 1, lesson: 'T1606.002',
    label: 'Forge a staff pass', why: 'This server vouches for people. With it you can print a pass in anyone\'s name, and mail and cloud storage will believe it.' });

  // ---------------------------------------------------------------- ransomware
  if (s.scenario.id === 'invoice' || s.scenario.id === 'forgotten-login') {
    const boss = H.includes('dc') ? 'dc' : H.includes('jump') && s.keys.has('domain-admin') ? 'jump' : undefined;
    if (s.known.has('backup') && !s.backupsDead) add({
      kind: 'wreck', group: 'finish', from: boss ?? H[0] ?? 'internet', to: 'backup', minutes: 15, noise: 3, lesson: 'T1490',
      label: 'Destroy the backups', why: 'If a clean copy survives, they rebuild and never pay. Take it away and they have no way back. This is very loud.',
      ...(!boss ? { locked: 'Needs the domain administrator login and a machine on the server island.' } : {}), ...lockedBy('immutable-backups') });
    const riggable = [H.includes('dc') ? 'dc' : '', H.includes('patch') && s.infected.get('patch') === 'admin' ? 'patch' : ''].filter(Boolean);
    if (!s.rigged || !H.includes(s.rigged)) for (const r of riggable) add({
      kind: 'rig', group: 'finish', from: r, to: r, minutes: 20, noise: 2, lesson: r === 'dc' ? 'T1484.001' : 'T1072',
      label: r === 'dc' ? 'Prepare the final order' : 'Load the update server', why: r === 'dc' ? 'Every machine obeys rules from the domain controller. Write one more rule that says: run this. Nothing happens until you give the word.' : 'Every machine installs what this server hands out. Put your program in the queue. Nothing happens until you give the word.',
      ...(r === 'patch' ? lockedBy('app-allowlisting') : {}) });
    if (H.length) {
      const ready = s.rigged && H.includes(s.rigged), left = goals(s).find((g) => g.id !== 'encrypt' && !g.done);
      add({
        kind: 'encrypt', id: 'encrypt', group: 'finish', from: s.rigged ?? H[0], to: s.rigged ?? H[0], minutes: 10, noise: 3, lesson: 'T1486',
        label: 'Turn out the lights', why: left ? `Every machine locks at once and the attack ends here. Careful: you have not done this yet: ${left.text.toLowerCase()}. Without it they can recover, and you lose.` : 'Every machine locks at once. There is no hiding after this, and there is no need to.',
        ...(!ready ? { locked: 'First prepare the order on the domain controller or the update server.' } : s.bridgeUp ? { locked: 'The server bridge is up, so the order would never reach the offices.' } : {}) });
    }
  }

  // ---------------------------------------------------------------- staying hidden
  for (const h of H.filter((x) => s.done.has(`loud:${x}`)).slice(-3)) add({
    kind: 'clean', group: 'hide', from: h, to: h, minutes: 15, noise: 0, lesson: 'T1070.001',
    label: `Wipe your tracks on ${who(h)}`, why: 'Erase the records of what you did here. If someone comes to look, the story will have a hole in it. It fails if they keep copies elsewhere.', ...lockedBy('logging') });
  const maker = H.find((h) => h === 'dc' || h === 'jump' || h === 'itd-01' || h === 'itd-02');
  if (maker && !s.keys.has('spare') && !s.done.has('spare')) add({
    kind: 'spare', id: 'spare', group: 'hide', from: maker, to: maker, minutes: 15, noise: 1, lesson: 'T1136.002',
    label: 'Make yourself a spare account', why: 'If they find you and throw you out, you can walk back in through the gate under a name nobody checked.' });
  add({ kind: 'wait', id: 'lay-low', group: 'wait', minutes: 45, noise: 0, lesson: 'threat-hunting', label: 'Lay low', why: 'Do nothing for a while. Alerts get old, people go to lunch and suspicion fades. The clock keeps running.' });
  if (H.length) add({
    kind: 'settle', id: 'settle', group: 'finish', from: H[0], to: H[0], minutes: 10, noise: 3, lesson: 'T1486',
    label: 'Settle for what you have', why: 'Lock the machines you hold and leave. You will not reach your goal, but you do some damage. This ends the attack.' });
  // Nothing on offer may be impossible at the moment it is chosen.
  for (const m of list) if (!m.locked && !attackHolds(s, m)) m.locked = 'That way is closed right now.';
  return list;
}

const better = (a: ReturnType<typeof opens>) => !!a && a.ok && a.level === 'admin';

const WAKE: Record<string, string> = {
  'itd-01': 'The help desk laptop. The login used here opens the admin door to the servers.',
  'itd-02': 'The system administrator works here. The strongest password in the company might be in memory.',
  'exe-01': 'The chief executive reads mail on this laptop. So could you.',
  files: 'Every shared folder in the company sits on this server, along with whatever people wrote down in it.',
};

const NEEDS: Record<string, { lock: string; why: string; lesson: LessonId }> = {
  jump: { lock: 'Needs the help desk login. Try a laptop that IT has used.', why: 'The one door administrators use to reach the servers.', lesson: 'T1021.001' },
  dc: { lock: 'Needs the domain administrator login.', why: 'This server decides who can log in to what. Hold it and you hold the company.', lesson: 'T1078.002' },
  'erp-db': { lock: 'Needs the password that programs use to talk to it.', why: 'Every order, customer and price is in here.', lesson: 'T1078' },
  storage: { lock: 'Needs a cloud key or a forged staff pass.', why: 'Customer documents, scans and exports.', lesson: 'T1078.004' },
  data: { lock: 'Needs the master cloud key.', why: 'Years of shipping data about every customer.', lesson: 'T1078.004' },
  build: { lock: 'Needs the build robot\'s key. Programs often write keys down.', why: 'It builds the company\'s software, so it is trusted with powerful keys.', lesson: 'T1078.004' },
};

function goText(to: string, key: KeyId): Pick<Act, 'label' | 'why' | 'minutes' | 'noise'> & { lesson: LessonId } {
  const k = KEYS[key].name[0].toLowerCase() + KEYS[key].name.slice(1);
  if (to === 'jump') return { label: 'Cross the bridge to the admin jump server', why: `Use ${k}. Administrators come through here every day, so their logins are on the other side.`, minutes: 12, noise: 2, lesson: 'T1021.001' };
  if (to === 'dc') return { label: 'Take the domain controller', why: `Use ${k}. This server decides who can log in to what. After this, almost every machine here will obey you.`, minutes: 12, noise: 2, lesson: 'T1078.002' };
  if (key === 'contractor') return { label: 'Open the warehouse system', why: 'The contractor used to work on it, and his login still opens it. You get in as an ordinary user.', minutes: 12, noise: 1, lesson: 'T1078' };
  if (key === 'service') return { label: `Log in to ${who(to)} as a program`, why: 'Programs log in to each other all day with a password that never changes. Nobody is asked for a second key, because a program has no hands.', minutes: 12, noise: 1, lesson: 'T1078' };
  if (host(to).segment === 'cloud') {
    if (key === 'staff') return { label: 'Open the AI assistant as an employee', why: 'You have a worker\'s login, so the assistant takes your questions. It may be able to read more than that worker should.', minutes: 10, noise: 1, lesson: 'T1078.004' };
    return { label: `Open ${who(to)}`, why: `Use ${k}. The cloud does not care where you stand. It only checks the key.`, minutes: 12, noise: 1, lesson: key === 'token' ? 'T1550.001' : 'T1078.004' };
  }
  if (key === 'staff') return { label: `Open ${who(to)} as an employee`, why: 'This login is allowed to open shared folders, so it looks like a normal working day.', minutes: 8, noise: 1, lesson: 'T1078' };
  return { label: `Take over ${who(to)}`, why: `${cap(k)} may open this machine too. ${host(to).dept === 'IT' ? 'It belongs to IT, so better logins could be waiting.' : `It is used in ${host(to).dept}.`}`, minutes: 12, noise: key === 'domain-admin' ? 1 : 2, lesson: 'T1021.002' };
}

