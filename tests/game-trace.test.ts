import { it } from 'vitest';
import { newGame } from '../src/game/game';
import { playAttack, playDefense } from '../src/game/bots';
it('trace',()=>{ const [sc,side,d,seed]=(process.env.G??'invoice,attacker,guided,0').split(',') as any;
  const g=newGame({scenario:sc,side,difficulty:d,seed:+seed});
  if(side==='attacker') playAttack(g); else if(process.env.P){g.play('open-doors'); while(g.view().phase!=='over')g.advance(10);} else playDefense(g);
  for(const e of g.history().slice(0,90)) console.log(`${e.at} ${e.side[0]}${e.seen?'':'(h)'} ${e.outcome} ${e.title} [${e.from??''}>${e.to??''}] ${e.by??''} | ${e.detail}`);
  const v=g.view(); console.log(v.phase,v.minute,v.heat,v.defenses,v.keys.map(k=>k.id),JSON.stringify(v.goals),JSON.stringify(v.ending,null,1));
});
