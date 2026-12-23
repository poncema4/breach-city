import { it } from 'vitest';
import { appendFileSync } from 'node:fs';
const console={log:(...a:any[])=>appendFileSync(process.env.OUT!,a.map(x=>typeof x==='string'?x:JSON.stringify(x)).join(' ')+'\n')};
import { newGame } from '../src/game/game';
import { playAttack, playDefense } from '../src/game/bots';
import { SCENARIOS } from '../src/game/scenarios';
const N=+(process.env.N??40);
it('tune',()=>{
  const t0=performance.now(); let n=0;
  for(const side of ['attacker','defender','hintA','hintD','passive','bought'] as const) for(const sc of SCENARIOS){ const row:string[]=[];
    for(const difficulty of ['guided','standard','expert'] as const){ let mv=0,pk=0,w=0,min=0,up=0,gr:Record<string,number>={},ti:Record<string,number>={},att=0;
      for(let seed=0;seed<N;seed++){ const g=newGame({scenario:sc.id,side:side==='attacker'||side==='hintA'?'attacker':'defender',difficulty,seed}); n++;
        if(side.startsWith('hint')&&difficulty!=='guided')continue; let k=0; if(side==='attacker') k=playAttack(g); else if(side.startsWith('hint')){while(g.view().phase!=='over'&&k<400){const h=g.view().hint; if(h?.move){g.play(h.move);k++;}else g.advance(5);}} else if(side==='defender') playDefense(g); else {
          if(side==='bought'){ for(;;){const m=g.moves().filter(x=>x.id.startsWith('buy')&&!x.locked); if(!m.length)break; g.play(m[(seed*7+m.length)%m.length].id);} }
          g.play('open-doors'); while(g.view().phase!=='over') g.advance(20);}
        const e=g.view().ending; if(!e){console.log('STUCK',side,sc.id,difficulty,seed,g.view().minute,g.history().slice(-6).map(x=>x.title)); continue;} if(e.winner===(side==='attacker'||side==='hintA'?'attacker':'defender'))w++; min+=g.view().minute; up+=e.uptime;mv+=k;pk+=g.view().heat; gr[e.grade]=(gr[e.grade]??0)+1; ti[e.title]=(ti[e.title]??0)+1; att++;}
      row.push(`${Math.round(w/N*100)}% ${Math.round(min/N)}m mv${Math.round(mv/N)} h${Math.round(pk/N)} up${Math.round(up/N)} ${JSON.stringify(gr)} ${JSON.stringify(ti)}`);}
    console.log(Math.round(performance.now()-t0),side,sc.id,'\n  '+row.join('\n  '));}
  console.log('ms/game',(performance.now()-t0)/n);
},120000);
