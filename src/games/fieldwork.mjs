// Side jobs take place in the same room and never consume an order. Only the
// assigned object's number and finished state go to OBS. Rulings stay private.
const specs={
  dungeon:[['!mine','Miner'],['!hunt','Hunter'],'Mine a gold vein for extra loot or hunt a cave beast to lower the next chest’s damage.'],
  train:[['!stoke','Stoker'],['!weld','Welder'],'Stoke the engine and weld pipes. Combining both saves one missed connection per journey.'],
  trails:[['!leaf','Cutter'],['!nectar','Gatherer'],'Cut leaves and gather nectar. Completing both stores adds a crumb to your next delivery.'],
  checkpoint:[['!weigh','Weigher'],['!inspect','Examiner'],'Use the scale for a bag mismatch or inspect the pass for other cases. A matching tool and correct ruling earn one extra point.'],
  climber:[['!rope','Rope'],['!spikes','Spikes'],'Equip one item before a jump. A rope catches a miss at your ledge. Spikes add 3 points on a new best.'],
  nonogram:[['!ink','Ink'],['!chalk','Chalk'],'Your press belongs to a numbered tile. Ink proposes a fill and chalk proposes a cross. A matching pair prints the tile. Solo presses work alone.']
};

export function fieldwork(id,base) {
  const [one,two,hint]=specs[id],tools=[one,two],interactions=tools.map(t=>t[0]);
  const label=n=>tools[n-1]?.[1]||'Ready';
  const required=(ctx)=>Math.max(1,Math.ceil(Math.min(50,ctx.players||1)/4));
  const bonuses=s=>{
    const counts=[0,0];
    for(const n of s.kits.values())counts[n-1]++;
    const [first,second]=counts.map(n=>n>=(s.quota||1));
    return {miners:id==='dungeon'&&first,hunters:id==='dungeon'&&second,
      forage:id==='trails'&&first&&second,workshop:id==='train'&&first&&second&&!s.backup};
  };
  const original=new Set(base.personalVerbs||[]);
  return {...base,interactions,
    personalVerbs:[...original,...interactions.map(c=>c.slice(1))],
    create(ctx){return {...base.create(ctx),kits:new Map(),quota:0,backup:false};},
    leave(s,key){s.kits.delete(key);return base.leave?.(s,key);},
    validPersonal(s,cmd,ctx){
      return interactions.includes(cmd)||original.has(cmd.split(' ')[0].slice(1))&&
        (base.validPersonal?.(s,cmd,ctx)??true);
    },
    member(s,p,ctx){
      const m=base.member?.(s,p,ctx),kit=s.kits.get(p.key);
      if(!kit||m?.role==='Spectator'||m?.role==='Eliminated')return m;
      return {...m,role:label(kit),detail:(m?.detail||'')};
    },
    extraStats(s,p) {
      const facts=[{label:'Equipment',value:label(s.kits.get(p.key))}];
      if(id==='nonogram')facts.push({label:'Print tile',value:coordinate(cell(p.key))});
      return facts;
    },
    personal(s,cmd,ctx) {
      const n=interactions.indexOf(cmd)+1;
      if(!n)return base.personal?.(s,cmd,ctx);
      const {player:p}=ctx;
      if(id==='nonogram'&&s.cells[cell(p.key)])return {error:'Erase that square before changing it.'};
      if(s.kits.has(p.key)&&(id!=='nonogram'||s.kits.get(p.key)===n))return {error:'Your station is already in use.'};
      s.kits.set(p.key,n);
      s.quota||=required(ctx);
      if(id==='nonogram'){
        const spot=cell(p.key);
        const pair=Array.from(s.kits).some(([k,t])=>k!==p.key&&cell(k)===spot&&t===n);
        if(pair||!(ctx.hasPartner?.(p.key)??(ctx.players>25))){
          // Reuse the normal action path, including relay transitions and
          // clue awards. Pairing never reads the hidden solution.
          return {move:(n===1?'!fill ':'!mark ')+coordinate(spot)};
        }
      }
      return {note:p.label+' · '+label(n)+' ready',points:['train','dungeon','trails'].includes(id)?1:0};
    },
    view(s,ctx={}) {
      const v=base.view(s,{...ctx,...bonuses(s)});
      const kits=Object.fromEntries([...s.kits].filter(([key])=>/^\d+$/.test(key)));
      v.scene={...v.scene,kits,quota:s.quota||required(ctx),backup:s.backup};
      v.hint=hint+' '+v.hint;
      if(v.choices.length)v.actions=[...tools.map(([cmd,label])=>({cmd,label})),...(v.actions||[])];
      return v;
    },
    act(s,cmd,ctx) {
      const boost=bonuses(s);
      if(id==='train')s.workshop=boost.workshop;
      const result=base.act(s,cmd,{...ctx,...boost});
      if(result.error) return result;
      if(id==='checkpoint'){
        const weigh=s.previous.verdict==='detain';
        for(const award of result.awards||[])if(s.kits.get(award.key)===(weigh?1:2))award.points++;
      }
      if(id==='climber'){
        if(cmd!=='!turn')s.kits.delete(ctx.player.key);
      } else if(id==='nonogram'){
        // After an edit, either partner can address that tile again.
        for(const key of s.kits.keys())if(cell(key)===s.last)s.kits.delete(key);
      } else if(cmd!=='!lantern'){
        s.kits.clear();s.quota=0;
      }
      return result;
    }
  };
}
const cell=key=>(Number(key)-1)%25;
const coordinate=i=>'ABCDE'[i%5]+(Math.floor(i/5)+1);
