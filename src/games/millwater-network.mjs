import {rules as r,services,event} from './millwater-rules.mjs';

// Before the census every new business may raise the quota. After the census
// only its recorded signatures count, including those whose owners have left.
export const counted=(s,w)=>s.census?s.census.has(w.n):!!w.business;
export const quota=(s,ward)=>Math.ceil(ward.plots.filter(w=>counted(s,w)).length/r.ownersPerSpan);

export function spanOffer(s,n){
  const home=s.wards[s.seats.get(n).index];
  for(const ward of [home,...s.wards]){
    const left=quota(s,ward)-ward.spans-ward.reserved;
    if(left<=0)continue;
    const brickSeat=left>1?ward.stock[0]:undefined;
    return {ward:ward.index,count:brickSeat?1+r.brickSpanBonus:1,brickSeat};
  }
  return null;
}

export function reserveSpan(s,n){
  const plan=spanOffer(s,n);
  if(plan)s.wards[plan.ward].reserved+=plan.count;
  return plan;
}

const keyed=fn=>Object.fromEntries(services.map(k=>[k,fn(k)]));
function supply(s,ward){
  const {index,plots,letter,peak}=ward;
  const required=quota(s,ward);
  const signed=plots.filter(w=>counted(s,w));
  const pool=keyed(()=>[]),bonus=new Set();
  // Each source unit is a seat number. Zero is the hall, never a player.
  for(const w of plots){
    if(!pool[w.mode])continue;
    const site=w.mode===w.affinity&&!bonus.has(w.mode);
    if(site)bonus.add(w.mode);
    const units=r.output*(w.upgraded?r.upgradeMultiplier:1)+(site?r.siteBonus:0);
    for(let i=0;i<units;i++)pool[w.mode].push(w.n);
  }
  const annexes=signed.length?services.filter(k=>!signed.some(w=>w.mode===k))
    .slice(0,Math.max(0,services.length-signed.length)):[];
  for(const k of annexes)pool[k].push(...Array(r.output).fill(0));
  if(s.t>=r.peak&&signed.length)pool[peak].splice(-r.peakLoad);
  const demand=signed.reduce((a,w)=>a+w.floors-1,0);
  return {index,letter,required,connected:required>0&&ward.spans>=required,
    ferry:!!s.census&&!required,pool,annexes,peak,clock:ward.clock,clockLit:false,
    exports:keyed(()=>0),balance:keyed(k=>pool[k].length-demand),waiting:[]};
}

// A new signature can retire an annex. Protect only its existing recipients,
// so the grace period cannot be traded or extended by more arrivals.
function retireAnnexes(s,areas){
  if(!s.signedChange)return;
  for(const row of s.grid.assignments.values()){
    const a=areas[row.index];
    for(const k of services){
      const source=row.sources[k];
      if(source.grace||source.n||source.ward!==a.index||a.annexes.includes(k))continue;
      const key=row.id+'/'+k;
      if(!s.grace.has(key))s.grace.set(key,s.t+r.grace);
    }
  }
  s.signedChange=false;
}

function assign(s,areas,home,previous,imports){
  const local=areas[home.index],sources={};
  // Compute a complete triple first. A failed match leaves all pools intact.
  for(const k of services){
    const prior=previous?.sources[k];
    if(prior&&!prior.n&&s.grace.get(home.id+'/'+k)>s.t&&!local.annexes.includes(k)){
      sources[k]={n:0,ward:home.index,grace:true};
      continue;
    }
    let donor=prior?areas[prior.ward]:local;
    const canLend=a=>local.connected&&(a.connected||a.ferry)&&a.exports[k]<r.exportLimit;
    if(prior){
      if(donor!==local&&!canLend(donor))return false;
      if(!donor.pool[k].includes(prior.n))return false;
    }else if(!local.pool[k].length){
      if(!imports||!local.connected)return false;
      donor=null;
      for(const a of areas)if(a!==local&&canLend(a)&&a.pool[k].length&&
        (!donor||a.pool[k].length>donor.pool[k].length))donor=a;
      if(!donor)return false;
    }
    sources[k]={n:prior?.n??donor.pool[k][0],ward:donor.index};
  }
  for(const k of services){
    const src=sources[k],donor=areas[src.ward];
    if(src.grace){local.balance[k]++;continue;}
    donor.pool[k].splice(donor.pool[k].indexOf(src.n),1);
    if(donor!==local){
      donor.exports[k]++; donor.balance[k]--; local.balance[k]++;
    }
  }
  home.sources=sources;
  return true;
}

export function allocate(s){
  const old=s.grid.assignments, assignments=new Map(), areas=s.wards.map(w=>supply(s,w));
  const homes=[];
  let base=0,gained=false;
  retireAnnexes(s,areas);
  for(const w of s.seats.values()){
    w.lit=1; w.missing=null; w.sources=null;
    if(!counted(s,w))continue;
    base++;
    for(let floor=2;floor<=w.floors;floor++){
      const id=w.n+'/'+floor;
      homes.push({id,n:w.n,index:w.index,floor,since:w.built[floor],incumbent:old.has(id)});
    }
  }
  const priority=h=>(h.n+r.maxOwners-s.tie-1)%r.maxOwners;
  homes.sort((a,b)=>Number(b.incumbent)-Number(a.incumbent)||a.since-b.since||
    priority(a)-priority(b)||a.floor-b.floor);
  const tryHome=(h,retain,imports)=>{
    if(assignments.has(h.id))return false;
    const w=s.seats.get(h.n);
    if(w.lit+1!==h.floor||!assign(s,areas,h,retain?old.get(h.id):null,imports))return false;
    assignments.set(h.id,h);
    w.lit++;
    w.sources=keyed(k=>h.sources[k].n||null);
    if(!h.incumbent){
      gained=true;
      event(s,h.n,'supply',w.address+' · floor '+h.floor+' lit');
    }
    return true;
  };
  // Preserve incumbents across topology changes before allocating the surplus.
  for(const h of homes)if(h.incumbent)tryHome(h,true,true);
  for(const incumbents of [true,false]){
    for(const h of homes)if(h.incumbent===incumbents&&!tryHome(h,false,false)&&!assignments.has(h.id))
      areas[h.index].waiting.push(h);
    let more;
    do{
      more=false;
      for(const a of areas){
        if(a.waiting.length&&tryHome(a.waiting[0],false,true)){
          a.waiting.shift();more=true;
        }
      }
    }while(more);
    for(const a of areas)a.waiting.length=0;
  }
  if(gained)s.tie=(s.tie+1)%r.maxOwners;
  for(const w of s.seats.values())if(w.lit<w.floors&&counted(s,w)){
    const a=areas[w.index];
    w.missing=services.find(k=>a.balance[k]<0)??services.find(k=>!a.pool[k].length)??null;
  }
  const wards=areas.map(a=>{
    const w=s.wards[a.index];
    a.clockLit=a.clock&&services.every(k=>a.pool[k].length>=r.clockLoad);
    if(a.clockLit)for(const k of services)a.balance[k]-=r.clockLoad;
    return {letter:a.letter,required:a.required,spans:w.spans,bricks:w.stock.length,
      peak:a.peak,annexes:a.annexes,clock:a.clock,clockLit:a.clockLit,...a.balance};
  });
  return {assignments,wards,lit:base+assignments.size,target:base*2,
    spans:wards.reduce((v,w)=>v+w.spans,0),required:wards.reduce((v,w)=>v+w.required,0)};
}
