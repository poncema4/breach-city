import { it } from 'vitest';
import { newGame } from '../src/game/game';
import { playAttack, playDefense } from '../src/game/bots';
import { SCENARIOS } from '../src/game/scenarios';
const N=120;
it('tune',()=>{
  const t0=performance.now(); let n=0;
  for(const side of ['attacker','defender','passive','bought'] as const) for(const sc of SCENARIOS){ const row:string[]=[];
    for(const difficulty of ['guided','standard','expert'] as const){ let w=0,min=0,up=0,gr:Record<string,number>={},ti:Record<string,number>={},att=0;
      for(let seed=0;seed<N;seed++){ const g=newGame({scenario:sc.id,side:side==='attacker'?'attacker':'defender',difficulty,seed}); n++;
        if(side==='attacker') playAttack(g); else if(side==='defender') playDefense(g); else {
          if(side==='bought'){ for(;;){const m=g.moves().filter(x=>x.id.startsWith('buy')&&!x.locked); if(!m.length)break; g.play(m[(seed*7+m.length)%m.length].id);} }
          g.play('open-doors'); while(g.view().phase!=='over') g.advance(20);}
        const e=g.view().ending!; if(e.winner===(side==='attacker'?'attacker':'defender'))w++; min+=g.view().minute; up+=e.uptime; gr[e.grade]=(gr[e.grade]??0)+1; ti[e.title]=(ti[e.title]??0)+1; att++;}
      row.push(`${Math.round(w/N*100)}% ${Math.round(min/N)}m up${Math.round(up/N)} ${JSON.stringify(gr)} ${JSON.stringify(ti)}`);}
    console.log(side,sc.id,'\n  '+row.join('\n  '));}
  console.log('ms/game',(performance.now()-t0)/n);
},120000);
