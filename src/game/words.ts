/** A few plain words for a hard one, the first time it turns up in a guided game. */
const TERMS: [term: string, plain: string][] = [
  ['domain controller', 'which decides who may log in'], ['VPN gateway', 'the door for people who work from home'], ['admin jump server', 'the one door to all the servers'], ['update server', 'which hands new programs to every machine'],
  ['mail gateway', 'which opens every letter first'], ['web proxy', 'the way out to the internet'], ['terminal system', 'which runs the port'], ['data warehouse', 'where years of records lie'], ['key vault', 'the box with all the passwords'], ['partner gateway', 'where suppliers and customers pick up files'],
  ['network segmentation', 'which means walls inside the network'], ['endpoint detection', 'which means a guard on every machine'], ['multi-factor login', 'which means a second proof at the door'], ['central logging', 'which means all records in one safe place'],
];

export class Words {
  private known = new Set<string>();
  /** `keep` remembers what was explained. Looking at a screen twice must not change what it says. Words in `beside` are explained there already. */
  explain(text: string, keep: boolean, beside = ''): string {
    // A finding is evidence. It stays short, and the words get their turn in the next text.
    if (text.includes('Someone else controls')) return text;
    let out = text, left = 2;
    for (const [term, plain] of TERMS) {
      const at = out.toLowerCase().indexOf(term.toLowerCase());
      if (at < 0 || this.known.has(term) || beside.toLowerCase().includes(term.toLowerCase())) continue;
      if (keep) this.known.add(term);
      const end = at + term.length, next = out.slice(end, end + 1);
      if (!left || next === "'" || next === ',' || out.slice(end, end + 4) === ' and') continue;
      left--;
      out = `${out.slice(0, end)}, ${plain}${/^[.?)"]?$/.test(next) ? '' : ','}${out.slice(end)}`;
    }
    return out;
  }
}
