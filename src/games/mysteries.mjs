// Parallel inspections and mosaic restorations. Ship only public evidence,
// given marks and clues. Keep the stencil and scoring criteria on the host.
const rounds=14;
const coord=i=>'ABCDEFGHIJ'[i%10]+(1+Math.floor(i/10));
const ids=n=>Array.from({length:n},(_,i)=>i);
function mix(n){
  let t=n+0x6D2B79F5|0;
  t=Math.imul(t^t>>>15,t|1);
  t^=t+Math.imul(t^t>>>7,t|61);
  return (t^t>>>14)>>>0;
}
const ratio=(x,y)=>x+'/'+y;
const percent=s=>s.total?Math.floor(s.hits*100/s.total)+'%':'—';
const choice=([verb,label])=>({cmd:'!'+verb,label});
function parallel(rule){
  const choices=rule.answers.map(choice),actions=rule.tools.map(choice);
  const interactions=actions.map(a=>a.cmd);
  function assign(s,player){
    if(!s.people.has(player.key)){
      const allocated=new Set(Array.from(s.people.values(),p=>p.slot));
      let slot=0;
      while(allocated.has(slot))slot++;
      s.people.set(player.key,{slot,tool:slot%2,streak:0,best:0,hit:0,played:0,links:0,last:'Ready'});
    }
    return s.people.get(player.key);
  }
  function station(s,p){return {...rule.evidence(s,p),tool:p.tool,streak:p.streak,links:p.links};}
  // Keep a closed puzzle visible while the next is prepared privately.
  // A new arrival at a reused berth cannot inherit the old player's verdict.
  function revealed(s,ctx){return (ctx?.animating||s.turn>=rounds)?s.reveal:null;}
  function desk(s,p,reveal){
    if(!reveal)return station(s,p);
    return reveal.desks.get(p)??{waiting:true,tool:p.tool};
  }
  return {
    individual:true,verbs:rule.answers.map(q=>q[0]),personalVerbs:rule.tools.map(q=>q[0]),interactions,
    create({random=Math.random}={}){
      const s={people:new Map(),rounds,turn:0,total:0,hits:0,seed:Math.floor(random()*1e8),summary:rule.intro};
      rule.prepare(s);return s;
    },
    join:assign,leave(s,k){s.people.delete(k);},
    member(s,player,ctx){
      const p=assign(s,player),reveal=revealed(s,ctx);
      return {role:rule.roles[p.tool],level:1+Math.floor((p.hit+p.links)/4),
        detail:reveal?desk(s,p,reveal).verdict??'No ruling':rule.detail(s,station(s,p))};
    },
    playerChoices(s,player,v){return [...v.choices,...v.actions];},
    validPersonal(s,cmd){return s.turn<rounds&&interactions.includes(cmd);},
    personal(s,cmd,{player}){
      const tool=interactions.indexOf(cmd);
      if(tool<0||s.turn>=rounds)return {error:'Choose an available tool.'};
      const p=assign(s,player);
      p.tool=tool;
      return {points:0,note:player.label+' · '+rule.reading(s,station(s,p))};
    },
    view(s,ctx){
      const reveal=revealed(s,ctx),turn=reveal?.turn??s.turn;
      return {seconds:rule.seconds,choices:reveal?[]:choices,actions:reveal?[]:actions,
        prompt:reveal?s.summary:rule.prompt(s),hint:rule.hint,
        stats:[rule.unit+' '+ratio(turn+1,rounds),'Accuracy '+percent(s),'Goal '+rule.goal+'%'],
        scene:{...(reveal?.board??rule.public(s)),turn,accuracy:percent(s),target:rule.goal,
          revealed:!!reveal,desks:Array.from(s.people.values(),p=>desk(s,p,reveal))}};
    },
    stats(s,player,view){
      const p=assign(s,player),reveal=revealed(s,view),v=desk(s,p,reveal);
      const board=reveal?.board??s;
      return {personal:{...(!v.waiting&&rule.facts(board,v)),Streak:p.streak,Previous:p.last},
        shared:{Accuracy:percent(s),Goal:rule.goal+'%',[rule.unit]:ratio((reveal?.turn??s.turn)+1,rounds),...rule.shared(board)}};
    },
    act(s,cmd,ctx){
      if(interactions.includes(cmd))return this.personal(s,cmd,ctx);
      if(s.turn>=rounds)return {error:'Shift complete.'};
      const plays=new Map();
      for(const order of ctx.responses?.length?ctx.responses:[{cmd,player:ctx.player}]){
        const move=choices.findIndex(c=>c.cmd===order.cmd);
        if(move<0||!order.player)return {error:'Choose a valid ruling.'};
        plays.set(order.player.key,{move,player:order.player});
      }
      const jobs=Array.from(plays,([key,{player,move}])=>{
        const p=assign(s,player),v=station(s,p);
        return {key,p,v,ok:rule.correct(s,v)===move,line:rule.line(v)};
      });
      let good=0;
      const awards=jobs.map(({key,p,v,ok,line})=>{
        const matching=jobs.filter(job=>job.line===line);
        const link=ok&&matching.every(job=>job.ok)&&(jobs.length===1||matching.length>1);
        if(link)p.links++;
        p.streak=ok?p.streak+1:0;p.best=Math.max(p.streak,p.best);
        p.played++;p.hit+=+ok;good+=+ok;
        p.last=(ok?'✓ ':'× ')+rule.reason(s,v)+(link?' +link':'');
        return {key,points:ok?2+Math.min(3,Math.floor(p.streak/3))+Number(link):0};
      });
      const desks=new Map(Array.from(s.people.values(),p=>[p,station(s,p)]));
      for(const {p,ok} of jobs)Object.assign(desks.get(p),{correct:ok,verdict:p.last});
      s.reveal={turn:s.turn,board:{...rule.public(s),...rule.completed?.(s)},desks};
      s.turn++;s.total+=jobs.length;s.hits+=good;
      const result={awards,points:good,delay:3,note:ratio(good,jobs.length)+' right · '+percent(s)+' overall'};
      if(s.turn>=rounds){
        result.end=s.hits*100>=s.total*rule.goal?'won':'lost';
        result.note=(result.end==='won'?rule.win:rule.loss)+' · '+ratio(s.hits,s.total)+' right';
      }else rule.prepare(s);
      s.summary=result.note;return result;
    }
  };
}

const seals=['Ash','Bay','Elm'];
function faults(s,d){
  return [d.seal!==s.seal?'seal':'',d.expires<s.day?'expired':'',
    Math.abs(d.weight-d.claim)>s.tolerance?'weight':''].filter(Boolean);
}
const checkpoint=parallel({
  seconds:26,unit:'Shift',goal:78,intro:'Keep the night ferries moving.',
  win:'The harbour stays open',loss:'The port is under review',
  answers:[['pass','Admit ferry'],['hold','Detain ferry']],
  tools:[['stamp','Read stamp'],['weigh','Scale delta']],roles:['Seal auditor','Weighmaster'],
  hint:'Read your berth. Match the required seal, expiry ≥ today and cargo difference ≤ tolerance. !pass only if all three match. !hold otherwise. A flawless tool team earns a bonus.',
  prepare(s){
    s.day=11+s.turn;s.seal=seals[mix(s.seed+s.turn)%3];
    s.tolerance=s.turn<4?0:mix(s.seed+s.turn+45)%3;
  },
  evidence(s,p){
    const r=mix(s.seed+s.turn*4099+p.slot);
    const invalid=(r%11)<5,code=invalid?1+((r>>>4)%(s.turn<5?3:6)):0;
    const claim=10+((r>>>8)%78),diff=code===3||code===5||code===6
      ?s.tolerance+1+((r>>>7)%3):(r>>>6)%(s.tolerance+1);
    return {seal:code===1||code===4||code===5?seals[(seals.indexOf(s.seal)+1+(r>>>18)%2)%3]:s.seal,
      expires:code===2||code===4||code===6?s.day-1-(r>>>12)%3:s.day+(r>>>10)%5,
      claim,weight:claim+(r&1024?diff:-diff)};
  },
  line:d=>d.tool,correct:(s,d)=>Number(faults(s,d).length>0),
  reason:(s,d)=>faults(s,d).join(' + ')||'valid',
  public:s=>({day:s.day,seal:s.seal,tolerance:s.tolerance}),
  prompt:s=>'Day '+s.day+' · '+s.seal+' seal · weight within ±'+s.tolerance+' kg',
  detail:(s,d)=>d.seal+' to '+d.expires+' · '+d.claim+'→'+d.weight+' kg',
  reading:(s,d)=>d.tool?'Cargo gap '+Math.abs(d.claim-d.weight)+' kg':d.seal+' valid to '+d.expires,
  facts:(s,d)=>({Stamp:d.seal+' until day '+d.expires,'Declared → scale':d.claim+' → '+d.weight+' kg',
    Tool:d.tool?'Gap '+Math.abs(d.claim-d.weight)+' kg':'Days left '+(d.expires-s.day)}),
  shared:s=>({Today:s.day,Seal:s.seal,Tolerance:'±'+s.tolerance+' kg'})
});

// Group all possible 10-cell lines by their clue string. Pin the smallest
// candidate group at each step until every row has a unique reconstruction.
const run=row=>row.join('').split('0').filter(Boolean).map(t=>t.length).join(' ')||'0';
const groups=new Map();
for(let i=0;i<1024;i++){
  const row=ids(10).map(j=>(i>>j)&1),key=run(row);
  if(!groups.has(key))groups.set(key,[]);
  groups.get(key).push(row);
}
function givens(row,key){
  let options=groups.get(key);
  const marks=Array(10).fill(-1);
  while(options.length>1){
    let best=options,at=-1;
    for(let i=0;i<10;i++){
      const keep=options.filter(c=>c[i]===row[i]);
      if(keep.length<best.length){best=keep;at=i;}
    }
    marks[at]=row[at];options=best;
  }
  return marks;
}
// Ten-bit wide stained glass motifs, mirrored on successive voyages.
const designs=[
  [0,204,510,1023,1023,510,252,120,48,0],
  [48,48,120,252,510,204,204,252,204,204],
  [12,24,48,124,254,447,447,254,124,0],
  [204,510,1023,819,891,1023,510,252,72,204],
  [32,48,56,60,62,32,1023,510,252,0],
  [0,120,252,462,1023,1023,252,252,204,204],
  [48,252,462,819,819,1023,510,252,120,48]
];
const nonogram=parallel({
  seconds:35,unit:'Pane',goal:75,intro:'Restore the stained glass observatory.',
  win:'The lanterns are lit',loss:'Too many fractured panes',
  answers:[['fill','Ink cell'],['cross','Leave blank']],
  tools:[['row','Row lens'],['column','Column lens']],roles:['Row restorer','Column restorer'],
  hint:'Find your coordinate. Clues list solid runs separated by at least one blank. Gold = filled, × = blank. !row or !column reads a clue. Correct partners on one line earn a bonus.',
  prepare(s){
    const motif=designs[(s.seed+s.turn)%designs.length],salt=mix(s.seed+s.turn);
    const rows=ids(10).map(i=>ids(10).map(j=>(motif[(salt&1)?i:9-i]>>((salt&2)?j:9-j))&1));
    if(s.turn>=7)rows.forEach(line=>line.forEach((v,i)=>line[i]=1-v));
    s.rows=rows.map(run);s.cols=ids(10).map(j=>run(rows.map(line=>line[j])));
    s.answer=rows.flat();s.marks=rows.flatMap((line,i)=>givens(line,s.rows[i]));
    s.open=ids(100).filter(i=>s.marks[i]<0).sort((a,b)=>mix(a+salt)-mix(b+salt));
  },
  evidence(s,p){
    const cell=s.open[p.slot%s.open.length];
    return {cell,coord:coord(cell)};
  },
  correct:(s,d)=>1-s.answer[d.cell],
  reason:(s,d)=>d.coord+(s.answer[d.cell]?' ink':' blank'),
  line:d=>d.tool?'C'+d.cell%10:'R'+Math.floor(d.cell/10),
  public:s=>({rows:[...s.rows],cols:[...s.cols],marks:[...s.marks]}),
  completed:s=>({marks:[...s.answer],open:[]}),
  prompt:s=>'Pane '+(s.turn+1)+' · Restore your own coordinate',
  detail:(s,d)=>d.coord+' · '+d.links+' line bonuses',
  reading:(s,d)=>d.coord+(d.tool?' column '+s.cols[d.cell%10]:' row '+s.rows[Math.floor(d.cell/10)]),
  facts:(s,d)=>({Cell:d.coord,Row:s.rows[Math.floor(d.cell/10)],Column:s.cols[d.cell%10]}),
  shared:s=>({Unknown:s.open.length})
});
export const games={checkpoint,nonogram};
