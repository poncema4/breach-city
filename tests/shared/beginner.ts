import { BUY_ORDER, defendScore, resting } from '../../src/game/bots';
import { START } from '../../src/game/game';
import type { Game } from '../../src/game/types';

/**
 * Defends like somebody who is new to this. The careful bot always knows the best move, and real people do not, so a story that is
 * only fair to the bot is not fair. This one makes the best move about half of the time and otherwise opens the newest alert.
 * It thinks for a few minutes between two moves, works well and not perfectly, and picks half of its protections by feeling.
 */
export function playBeginner(g: Game, seed: number, skill = 0.75, sharp = 0.5): void {
  let r = seed * 7919 + 17;
  const roll = () => { r = (r * 48271) % 2147483647; return r / 2147483647; };
  for (let n = 0; n < 9; n++) {
    const shop = g.moves().filter((m) => m.id.startsWith('buy:') && !m.locked);
    if (!shop.length) break;
    const known = BUY_ORDER[g.view().scenario.id].map((d) => shop.find((m) => m.id === `buy:${d}`)).find(Boolean);
    g.play((n % 2 === 0 && known ? known : shop[Math.floor(roll() * shop.length)]).id);
  }
  g.play(START);
  const last = new Map<string, number>();
  for (let n = 0; n < 500 && g.view().phase !== 'over'; n++) {
    const v = g.view(), moves = g.moves().filter((m) => !m.locked && !resting(v, m.id, last.get(m.id)));
    const top = moves.map((m) => ({ m, score: defendScore(m, v) })).sort((a, b) => b.score - a.score)[0];
    const newest = v.alerts.filter((a) => a.state === 'new').map((a) => moves.find((m) => m.id === `check:${a.id}`)).filter(Boolean).at(-1);
    const pick = roll() >= sharp && newest ? newest : top && top.score >= 85 ? top.m : undefined;
    if (!pick) { g.advance(10); continue; }
    last.set(pick.id, v.minute);
    g.play(pick.id, { skill });
    if (g.view().phase === 'live') g.advance(3 + Math.floor(roll() * 5));
  }
}
