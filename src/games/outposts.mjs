// The settlement advances only on an expedition order. Private production
// stations run independently, with a new shift each cycle or pair of strides.
const choice=(cmd,label)=>({cmd:'!'+cmd,label});
const safe=n=>Number.isSafeInteger(n)&&n>0&&n<1000000?n:0;
const ratio=(x,y)=>x+'/'+y;
function operator(s,p){
  if(!s.people.has(p.key))s.people.set(p.key,{role:'Apprentice',xp:0,jobs:0,charge:0,line:-1,deliveries:[0,0]});
  return s.people.get(p.key);
}
function shift(s){
  s.epoch++;
  for(const w of s.people.values())if(w.charge===2)w.charge=0;
}
function position(w){
  return {charge:w.charge,line:w.line,jobs:w.jobs,deliveries:w.deliveries[0]+w.deliveries[1]};
}
function quarters(){
  return {people:new Map(),pool:[0,0],quota:1,epoch:1,over:false};
}
function work(game,stations){
  const interactions=stations.map(([cmd])=>'!'+cmd);
  return {
    ...game,interactions,personalVerbs:stations.map(([cmd])=>cmd),
    join(s,p){
      operator(s,p);
      s.quota=Math.max(s.quota,Math.ceil(Math.min(60,s.people.size)/4));
    },
    leave(s,key){s.people.delete(key);},
    member(s,p){
      const w=s.people.get(p.key);
      return {role:w?.role||'Apprentice',detail:(w?.xp||0)+' XP · '+(w?.jobs||0)+' orders',
        level:1+Math.floor((w?.xp||0)/4)};
    },
    validPersonal(s,cmd){return !s.over&&interactions.includes(cmd);},
    personal(s,cmd,{player}){
      const line=interactions.indexOf(cmd),w=s.people.get(player.key);
      if(!this.validPersonal(s,cmd))return {error:'Choose an open station.'};
      if(w?.charge===2)return {error:'Shipment sent. Help with the next expedition order.'};
      this.join(s,player);
      const [,role,item,apply]=stations[line],q=operator(s,player);
      if(q.line!==line){q.line=line;q.charge=0;}
      q.role=role;
      if(++q.charge===1)return {points:0,note:player.label+' · '+role+' 1/2 · Repeat '+cmd};
      q.xp+=2;q.deliveries[line]++;
      const delivered=++s.pool[line]===s.quota;
      if(delivered){apply(s);s.pool[line]=0;}
      return {points:2,note:player.label+' · '+item+' '+(delivered?'ready':ratio(s.pool[line],s.quota))};
    },
    view(s){
      const v=game.view(s);
      v.actions=s.over?[]:stations.map(([cmd,,item],i)=>choice(cmd,item+' '+ratio(s.pool[i],s.quota)));
      v.scene.seats=Array.from(s.people.values(),position);
      v.scene.pool=s.pool.slice();v.scene.quota=s.quota;
      return v;
    },
    act(s,cmd,ctx){
      if(interactions.includes(cmd))return this.personal(s,cmd,ctx);
      if(s.over||!game.view(s).choices.some(x=>x.cmd===cmd))return {error:'Choose one of the displayed orders.'};
      this.join(s,ctx.player);
      const w=operator(s,ctx.player);
      const {role,...result}=game.run(s,cmd);
      w.role=role;w.xp+=result.points;w.jobs++;
      if(result.end)s.over=true;
      return result;
    },
    stats(s,p){
      const w=s.people.get(p.key);
      const personal={'My station':(w?.line>=0?stations[w.line][1]:'Unassigned')+' '+ratio(w?.charge||0,2),
        Orders:w?.jobs||0,[stations[0][2]]:w?.deliveries[0]||0,[stations[1][2]]:w?.deliveries[1]||0};
      return {personal,shared:game.shared(s)};
    }
  };
}

const names=['Bunks','Greenhouse'];
function plan(s){
  const n=(s.cycle+s.diagrams)%3;
  return [[2,2],[3,1],[1,3]][n];
}
const air=work({
  verbs:['vent','bypass'],
  create({legacy={}}={}){
    return {...quarters(),diagrams:safe(legacy.diagrams),heat:[0,0],air:[0,0],cycle:0,
      coolant:2,bypass:false,boost:0,trips:0,last:-1};
  },
  view(s){
    const need=plan(s),choices=[];
    const {coolant,bypass,boost,trips,cycle,diagrams,last}=s;
    for(let i=0;i<2;i++){
      if(s.air[i]>=need[i])continue;
      const danger=!bypass&&s.heat[1-i]>=3;
      choices.push(choice('vent '+names[i].toLowerCase(),bypass?'To tank':danger?'Overheat':names[1-i]+' +1 heat'));
    }
    if(!bypass&&coolant)choices.push(choice('bypass','Divert next heat'));
    const urgent=s.heat.some((n,i)=>n===3&&s.air[1-i]<need[1-i]);
    return {seconds:0,choices:s.over?[]:choices,scene:{heat:s.heat.slice(),air:s.air.slice(),need,coolant,bypass,boost,trips,cycle,diagrams,last},
      stats:['Cycle '+(cycle+1)+'/3',coolant+' coolant',trips+'/3 trips'],
      prompt:bypass?'Next exhaust goes to the tank. Choose a room.':urgent?'Hot return! Divert exhaust before another vent.':'Fill both rooms without sending heat above 3.',
      hint:'Each vent warms the other room by 1. Rooms cool 1 after a cycle. Three overheats lose. !bypass protects the next vent. Use !scrub twice for bonus air or !chill twice for coolant each cycle.'};
  },
  run(s,cmd){
    if(cmd==='!bypass'){
      s.bypass=true;s.coolant--;
      return {role:'Valve tender',points:1,note:'Tank armed · Next vent adds no heat'};
    }
    const i=Number(cmd.endsWith('greenhouse')),j=1-i,need=plan(s);
    s.last=i;
    if(!s.bypass&&s.heat[j]===3){
      s.trips++;
      return {role:'Inspector',points:0,note:names[j]+' overheated · Valve rolled back · '+s.trips+'/3 trips',
        ...(s.trips===3?{end:'lost'}:{})};
    }
    const extra=s.boost>0&&need[i]-s.air[i]>=2;
    if(extra)s.boost--;
    s.air[i]+=extra?2:1;
    if(!s.bypass)s.heat[j]++;
    s.bypass=false;
    const role=i?'Botanist':'Respirator tech';
    if(!s.air.every((a,k)=>a===need[k]))return {role,points:2,note:names[i]+' · '+ratio(s.air[i],need[i])+' air'};
    if(s.cycle===2)return {role,points:4,end:'won',note:'Shelter sealed · Diagram '+(s.diagrams+1)+' saved',
      legacy:{diagrams:s.diagrams+1}};
    s.heat=s.heat.map(n=>Math.max(0,n-1));
    s.air=[0,0];s.cycle++;shift(s);
    return {role,points:3,note:'Stable cycle · Both rooms cool 1'};
  },
  shared(s){
    const n=plan(s);
    return {Cycle:ratio(s.cycle+1,3),Bunks:ratio(s.air[0],n[0])+' air · '+s.heat[0]+' heat',
      Greenhouse:ratio(s.air[1],n[1])+' air · '+s.heat[1]+' heat',Coolant:s.coolant,Boosts:s.boost,Trips:ratio(s.trips,3)};
  }
},[['scrub','Filter tech','Air boosts',s=>s.boost++],['chill','Chiller tech','Coolant',s=>s.coolant++]]);

const chaser=work({
  verbs:['walk','rest','feed'],
  create({legacy={}}={}){
    const spring=legacy.spring===true;
    return {...quarters(),trips:safe(legacy.trips),spring,step:0,turn:0,stamina:4,trust:0,
      water:0,rations:2,nets:0,cloud:2,journal:safe(legacy.journal),last:'idle'};
  },
  view(s){
    const {trips,spring,step,turn,stamina,trust,water,rations,nets,cloud,last}=s;
    const choices=[];
    if(stamina)choices.push(choice('walk','Stride −1'));
    if(stamina<5)choices.push(choice('rest',nets||water>=2?'Rest +3':'Rest · Cloud +1'));
    if(rations)choices.push(choice('feed','Trust +1 · Energy +2'));
    return {seconds:0,choices:s.over?[]:choices,scene:{trips,spring,step,turn,stamina,trust,water,rations,nets,cloud,last},
      stats:['Meadow '+step+'/8',water+'/2 water',stamina+'/5 energy'],
      prompt:water===2?'Both tanks full. Reach the meadow by dusk.':'Rain at '+cloud+' · '+(12-turn)+' moves to reach the meadow.',
      hint:'Reach step 8 with two tanks in 12 moves. Rest drifts rain one step. Feed twice and finish with energy to unlock a spring. Every two strides use !net twice to block drift or !graze twice to add a ration.'};
  },
  run(s,cmd){
    s.turn++;s.last=cmd.slice(1);
    let role='Trail guide',points=1,note;
    if(cmd==='!walk'){
      s.step++;s.stamina--;note='Stride '+s.step+'/8';
      if(s.step%2===0)shift(s);
      if(s.water<2&&(s.step===s.cloud||(s.spring&&s.step===6))){
        s.water++;s.cloud=s.step+3;points=3;
        note='Cistern '+s.water+' filled';role='Rain keeper';
      }
    }else if(cmd==='!feed'){
      s.rations--;s.trust++;role='Herd keeper';s.stamina=Math.min(5,s.stamina+2);note='Trust +1 · Energy '+s.stamina;
    }else{
      role='Camp keeper';s.stamina=Math.min(5,s.stamina+3);
      note='Rested · Energy '+s.stamina;
      if(s.water<2){
        if(s.nets){s.nets--;note+=' · Cloud anchored';}
        else {s.cloud++;note+=' · Cloud at '+s.cloud;}
      }
    }
    if(s.step===8&&s.water===2){
      const spring=s.trust>=2&&s.stamina>0;
      return {role,points:points+3,note:spring?'Trust earned · Spring marked at step 6':'Both cisterns delivered to the meadow',
        end:'won',legacy:{trips:s.trips+1,spring,journal:s.journal+s.water}};
    }
    if(s.turn>=12||s.step>=8)return {role,points:0,note:s.step>=8?'The village reached shelter short of water':'Dusk closed the trail',end:'lost'};
    return {role,points,note};
  },
  shared(s){
    return {Meadow:ratio(s.step,8),Energy:ratio(s.stamina,5),Water:ratio(s.water,2),
      Trust:s.trust,Rations:s.rations,'Until dusk':12-s.turn};
  }
},[['net','Cloud weaver','Nets',s=>s.nets++],['graze','Forager','Rations',s=>s.rations++]]);

export const games={air,chaser};
