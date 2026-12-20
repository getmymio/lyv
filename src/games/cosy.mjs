// Commands advance these worlds. No off-screen hunger, missed shifts or failed harvests.
const choice = (cmd,label) => ({cmd,label});
const record = n => Number.isSafeInteger(n) && n > 0 && n < 1e8 ? n : 0;

const jobNames = {brew:'Berry tea',cook:'Supper',clean:'Clear table'};
const recipes = ['honey rolls','cherry pie','plum tarts','rye bread','star buns','apple cake'];
const innGuests = ['Mira','Otto','Luma','Juno','Fern','Ash'];
const jobs=['brew','cook','clean'];
const professions={brew:'Brewer',cook:'Chef',clean:'Steward'};
const staffLevel=p=>1+Number(p.jobs>=2)+Number(p.mastery>0)+Number(p.variety.length===3);
const tavern = {
  interactions:['!tea','!stew'],
  verbs:[...jobs,'craft','serve','tea','stew'],
  extraStats(s,p){
    const q=s.staff.find(w=>w.key===p.key);
    return [{label:'My cooker',value:(q?.dish||'Empty')+' '+(q?.charge||0)+'/2'},
      {label:'Side dishes',value:q?.dishes||0}];
  },
  create({legacy}) {
    const shifts=record(legacy.shifts);
    return {shifts,services:2,round:0,done:[],tips:0,last:'',rush:shifts%3,staff:[],stars:0,prepared:[],active:null};
  },
  join(s,{key,label}) {
    if(!s.staff.some(p=>p.key===key)) s.staff.push({key,label,signature:'',jobs:0,mastery:0,variety:[],tips:0,prepared:false});
    s.services=Math.max(s.services,2*Math.ceil(Math.min(60,s.staff.length)/6));
  },
  leave(s,key) {
    s.staff=s.staff.filter(p=>p.key!==key);
    if(s.active===key) s.active=null;
  },
  member(s,player) {
    const p=s.staff.find(p=>p.key===player.key);
    return {role:professions[p?.signature]||'Apprentice',detail:`${p?.jobs??0} jobs · ${p?.tips??0} tips`,level:p?staffLevel(p):1};
  },
  parse(s,cmd) {
    if(this.interactions.includes(cmd))return s.done.length<3?cmd:null;
    if(cmd==='!serve')return !s.done.length?'!'+jobs[s.rush]:'!'+jobs.find(j=>!s.done.includes(j));
    if(/^!craft (brew|cook|clean)$/.test(cmd)) return cmd;
    return jobs.includes(cmd.slice(1))&&!s.done.includes(cmd.slice(1))?cmd:null;
  },
  view(s) {
    const recipe=recipes[s.shifts%recipes.length];
    const names=[0,1].map(i=>innGuests[(s.shifts*2+i+2*s.round)%innGuests.length]);
    const pending=jobs.filter(job=>!s.done.includes(job));
    const priority=s.done.length===0 ? jobs[s.rush] : '';
    const labels={...jobNames,cook:s.round?recipe[0].toUpperCase()+recipe.slice(1):jobNames.cook};
    const active=s.staff.find(p=>p.key===s.active);
    const {shifts,round,done,tips,last,stars,prepared}=s;
    const choices=pending.map(job=>choice('!'+job,labels[job]+(priority===job?' ★':'')));
    const prep=pending.find(job=>!prepared.includes(job));
    if(prep) choices.push(choice('!craft '+prep,'Prep bonus'));
    return {
      seconds:0,scene:{shifts,services:s.services,round,done,tips,last,stars,prepared,names,priority,labels,
        cookers:s.staff.map(q=>({dish:q.dish||'',charge:q.charge||0,dishes:q.dishes||0})),
        staff:active?{label:active.label,...this.member(s,active)}:null},
      stats:[`Service ${round+1}/${s.services}`,`${tips} tips`,stars>=3?'Gold menu':`Stars ${stars}/3`],
      prompt:!pending.length?`New recipe · ${recipe}. ${stars>=3?'Golden menu earned!':'Inn reopened!'}`:
        s.services>2?`Service ${round+1}/${s.services} · Type !serve to take the next open job.`:
        round?`The baker brought ${recipe}! Repeat your specialty for a star.`:
          'Serve three jobs twice. Prepare a job first for a menu star.',
      hint:'Use !tea twice for 2 tips or !stew twice for 1 star at your cooker. Serve a main job to reset. !craft brew, !craft cook or !craft clean prepares a bonus once per player. Your first job sets your specialty. Repeat it, serve a prepared job or cover all jobs for a star. Earn 3 for gold.',
      choices,
      actions:[...(pending.length?[choice('!tea','My tea'),choice('!stew','My stew')]:[]),...(s.services>2?[choice('!serve','Next job')]:[]),...pending.filter(job=>job!==prep&&!prepared.includes(job)).map(job=>choice('!craft '+job,'Prepare '+job))],
    };
  },
  act(s,cmd,{player,legacy}) {
    if(this.interactions.includes(cmd)){
      if(s.done.length===3)return {error:'Dinner is over.'};
      this.join(s,player);
      const p=s.staff.find(w=>w.key===player.key),dish=cmd.slice(1);
      if(p.charge===2)return {error:'Serve a job to clear your cooker.'};
      if(p.dish!==dish){p.dish=dish;p.charge=0;}
      s.active=p.key;s.last=dish;p.charge++;
      if(p.charge===1)return {note:player.label+' · '+dish+' 1/2 · Repeat '+cmd,points:0};
      p.dishes=(p.dishes||0)+1;
      if(dish==='tea'){s.tips+=2;p.tips+=2;}else s.stars++;
      return {note:player.label+(dish==='tea'?' · Pot of tea +2 tips':' · Winter stew +1 star'),points:2};
    }
    if(cmd==='!serve')cmd=this.parse(s,cmd);
    const prep=cmd.startsWith('!craft ');
    const job=prep?cmd.slice(7):cmd.slice(1);
    if(!jobs.includes(job)||s.done.includes(job)) return {error:'That job is already done. Try a lit request.'};
    const known=s.staff.find(p=>p.key===player.key);
    if(prep&&(known?.prepared||s.prepared.includes(job))) return {error:'Prep used. Serve an open request.'};
    this.join(s,player);
    const p=known??s.staff.at(-1);
    s.active=p.key;
    p.signature||=job;
    s.last=job;
    if(prep) {
      p.prepared=true;
      s.prepared.push(job);
      return {note:`${p.label} prepared ${jobNames[job].toLowerCase()}. Serve for a star!`,points:1};
    }
    const mastery=p.signature===job && p.variety.includes(job);
    const fullSet=p.variety.length===2&&!p.variety.includes(job);
    const star=mastery || fullSet || s.prepared.includes(job);
    const tip=!s.done.length && jobs[s.rush]===job ? 2 : 1;
    const points=tip+Number(star);
    if(p.charge===2)p.charge=0;
    p.jobs++;
    p.tips+=tip;
    if(mastery) p.mastery++;
    if(!p.variety.includes(job)) p.variety.push(job);
    s.done.push(job);
    s.tips+=tip;
    s.stars+=Number(star);
    if(s.done.length<3) return {note:`${p.label} · ${professions[p.signature]} Lv ${staffLevel(p)} · +${tip} tip${tip>1?'s':''}${star?' · ★':''}`,points};
    if(s.round+1<s.services) {
      s.round++;
      s.done=[];
      s.prepared=[];
      s.rush=(s.rush+1)%3;
      s.last='hearth';
      if(s.round>1)return {note:`${player.label} finished a sitting. Next guests seated.`,points};
      return {note:`${player.label} lit the hearth. A baker steps inside!`,points};
    }
    return {note:`${s.stars>=3?'Golden menu':'New recipe'} · ${recipes[s.shifts%recipes.length]} · ${s.tips}/${4*s.services} tips`,
      end:'won',points,legacy:{shifts:s.shifts+1,bestTips:Math.max(s.tips,record(legacy.bestTips)),
        goldenMenus:record(legacy.goldenMenus)+Number(s.stars>=3)}};
  }
};

const species = ['Sun barb','Blue sail','Rosefin'];
const visitors = ['Starlight ray','Apricot ray','Orchid ray'];
const fishChoices=['sun','blue','rose'];
const fishLevel=p=>1+Math.min(3,Math.floor((p?.bond||0)/2));
const publicFish=p=>({label:p.label,kind:p.kind,bond:p.bond,level:fishLevel(p),trick:p.trick});
const aquarium = {
  interactions:['!graze','!dive'],
  extraStats(s,p){
    const q=s.people.find(w=>w.key===p.key);
    return [{label:'My habitat',value:(q?.habitat||'Open')+' '+(q?.charge||0)+'/2'},
      {label:'Pearls found',value:q?.pearls||0}];
  },
  verbs:['graze','dive','adopt','feed','bubbles','decor','train'],
  capacity:250,
  create({legacy}) {
    return {people:[],target:3,shells:0,food:0,spotlight:null,last:'',album:record(legacy.album)&7,
      reefs:record(legacy.reefs),visitor:null};
  },
  join(s,{key,label}) {
    if(!s.people.some(p=>p.key===key)) {
      const kind=(s.reefs+s.people.length)%species.length;
      s.people.push({key,label,kind,bond:0,trick:'',feeds:0,currents:0});
      s.spotlight=s.people.at(-1);
      if(s.visitor===null&&s.shells<s.target)s.target=Math.max(s.target,3*Math.ceil(Math.min(60,s.people.length)/3));
    }
  },
  member(s,player) {
    const p=s.people.find(p=>p.key===player.key);
    return {role:p?species[p.kind]:'Keeper',level:fishLevel(p),detail:p?`Bond ${p.bond} · ${p.trick||'Untrained'}`:'Adopt a fish'};
  },
  leave(s,key) {
    s.people=s.people.filter(p=>p.key!==key);
    if(s.spotlight?.key===key) s.spotlight=s.people.at(-1)??null;
  },
  parse(s,cmd) {
    return /^!(graze|dive|adopt( sun| blue| rose)?|feed|bubbles|train|decor reef)$/.test(cmd)?cmd:null;
  },
  view(s) {
    const discovered=visitors.filter((_,i)=>s.album&(1<<i)).length;
    const ready=s.shells===s.target;
    const school=s.people.filter(p=>p.key!==s.spotlight?.key).slice(-5).map(publicFish);
    if(s.spotlight) school.unshift(publicFish(s.spotlight));
    return {
      seconds:0,
      scene:{school,habitats:s.people.map(q=>({habitat:q.habitat||'',charge:q.charge||0,pearls:q.pearls||0})),target:s.target,shells:s.shells,last:s.last,visitor:s.visitor,album:s.album,reefs:s.reefs,food:s.food,
        trained:s.people.filter(p=>p.trick).length},
      stats:[`Shells ${s.shells}/${s.target}`,`Album ${discovered}/3`,`Fish ${s.people.length}`],
      prompt:s.visitor!==null ? `${visitors[s.visitor]} has settled into your reef!` :
        ready?'Grow coral to meet a ray. Train your fish before the reef opens!':
        s.shells?'Feed for apricot, bubbles for starlight, mix both for orchid.':
          `Adopt sun, blue or rose. Earn ${s.target} shells with food or bubbles.`,
      hint:'!graze twice at kelp for 2 food shells. !dive twice at your oyster for 1 current shell and 3 bond. !adopt sun loves food, !adopt blue loves bubbles, !adopt rose likes both. !train teaches one trick per fish. All food lures apricot, all bubbles starlight, mix for orchid.',
      actions:[...(!ready?[choice('!graze','Grow kelp'),choice('!dive','Pearl dive')]:[]),
        ...fishChoices.map((fish,i)=>choice('!adopt '+fish,['Loves food','Loves bubbles','Likes both'][i]))],
      choices:s.visitor!==null?[]:ready?[choice('!decor reef','Grow coral'),choice('!train','Teach trick'),choice('!adopt','Meet fish')]:
        [choice('!adopt','Meet fish'),choice('!feed','Food +1'),choice('!bubbles','Current +1'),choice('!train','Teach trick')]
    };
  },
  act(s,cmd,{player}) {
    if(s.visitor!==null||!this.parse(s,cmd)) return {error:'Choose an available fish action.'};
    if(cmd==='!decor reef' && s.shells<s.target) return {error:'Fill the shell tray to grow coral.'};
    if((this.interactions.includes(cmd)||cmd==='!feed'||cmd==='!bubbles')&&s.shells===s.target) return {error:'The shell tray is full. Use !decor reef.'};
    const known=s.people.find(p=>p.key===player.key);
    if(!known && s.people.length>=this.capacity) return {error:'The reef is full. A new habitat opens next round.'};
    if(cmd==='!train'&&known?.trick) return {error:'Your fish knows its trick. Help the reef next.'};
    const kind=fishChoices.indexOf(cmd.split(' ')[1]);
    if(kind>=0&&known?.bond&&known.kind!==kind) return {error:'Your fish is already bonded to you.'};
    this.join(s,player);
    const p=known??s.people.at(-1);
    s.spotlight=p;
    s.last=cmd.slice(1).split(' ')[0];
    if(cmd==='!decor reef') {
      s.visitor=s.food===s.target ? 1 : s.food===0 ? 0 : 2;
      const fresh=!(s.album&(1<<s.visitor));
      s.album|=1<<s.visitor;
      s.reefs++;
      s.last='reef';
      return {note:`${fresh?'New visitor':'Welcome back'} · ${visitors[s.visitor]}!`,
        end:'won',points:1,legacy:{album:s.album,reefs:s.reefs}};
    }
    if(this.interactions.includes(cmd)){
      const grazing=cmd==='!graze',habitat=grazing?'Kelp':'Oyster';
      if(p.habitat!==habitat||p.charge===2){p.habitat=habitat;p.charge=0;}
      if(++p.charge===1)return {note:p.label+' · '+habitat+' 1/2 · Repeat '+cmd,points:0};
      const shells=Math.min(grazing?2:1,s.target-s.shells);
      if(grazing){s.food+=shells;p.feeds+=shells;p.bond++;}
      else {p.currents++;p.bond+=3;p.pearls=(p.pearls||0)+1;}
      s.shells+=shells;
      return {note:p.label+' · '+habitat+' +'+shells+' shells · Bond +'+(grazing?1:3),points:2};
    }
    if(s.last==='adopt') {
      if(kind>=0) p.kind=kind;
      return {note:`${p.label} · ${species[p.kind]} · ${['Loves food','Loves bubbles','Loves variety'][p.kind]}`,points:0};
    }
    if(cmd==='!train') {
      p.trick=['Leap','Twirl','Dash'][p.kind];
      p.bond+=2;
      return {note:`${p.label} taught ${p.trick} · Bond +2`,points:1};
    }
    const feed=cmd==='!feed';
    const liked=p.kind===2?(feed?p.currents:p.feeds)>0:feed===(p.kind===0);
    if(feed) {s.food++;p.feeds++;} else p.currents++;
    p.bond+=liked?2:1;
    s.shells++;
    return {note:`${p.label} · Bond +${liked?2:1} · +1 shell`,points:1+Number(p.bond>=4&&p.bond-(liked?2:1)<4)};
  }
};

const crops = ['corn','beans','pumpkin','berries'];
const projects = ['mill','bakery','fair'];
const roles={tend:'Cultivator',idle:'Farmhand',plant:'Grower',water:'Irrigator',forage:'Forager',mulch:'Gardener',harvest:'Reaper',deliver:'Courier'};
const workerLevel=p=>Math.min(5,1+Math.floor((p?.xp??0)/3));
const garden=s=>[crops[s.days%4],crops[(s.days+1)%4]];
const growing=p=>p.growth<p.goal;
const ripe=p=>!growing(p)&&!p.harvested;
const farm={
  interactions:['!tend corn','!tend beans'],
  verbs:['tend','plant','water','forage','mulch','harvest','deliver'],
  create({legacy}) {
    const days=record(legacy.days);
    const weather=['Sun','Sun','Sun'];
    weather[(days+1)%3]='Rain';
    return {days,weather,growthTarget:4,plots:[],workers:[],serial:0,steps:0,seeds:0,crates:0,last:'',active:null,target:'',done:false};
  },
  join(s,{key,label}) {
    if(!s.workers.some(w=>w.key===key)) {
      s.workers.push({key,label,look:s.serial++%12,job:'idle',xp:0,seeds:0,foraged:0,harvests:0,
        station:'mill',from:'mill',bed:garden(s)[(s.serial-1)%2],stage:0,baskets:0});
      if(!s.plots.some(p=>!growing(p))){
        s.growthTarget=Math.max(s.growthTarget,Math.ceil(Math.min(60,s.workers.length)*.85));
        for(const p of s.plots)p.goal=s.growthTarget;
      }
    }
  },
  member(s,player) {
    const w=s.workers.find(w=>w.key===player.key);
    return {role:roles[w?.job||'idle'],level:workerLevel(w),detail:`${w?.xp??0} XP · ${w?.seeds??0} seeds`};
  },
  extraStats(s,p) {
    const w=s.workers.find(a=>a.key===p.key);
    return [{label:'My bed',value:(w?.bed??'Empty')+' '+(w?.stage||0)+'/2'},{label:'Bonus crates',value:w?.baskets||0}];
  },
  leave(s,key) {
    s.workers=s.workers.filter(w=>w.key!==key);
    if(s.active===key) s.active=null;
    for(const p of s.plots) if(p.key===key) { p.label='Community'; p.key=null; }
  },
  parse(s,cmd) {
    if(s.done) return null;
    if(cmd==='!forage'||cmd==='!deliver') return cmd;
    const m=/^!(tend|plant|water|mulch|harvest)(?: (corn|beans|pumpkin|berries))?$/.exec(cmd);
    if(!m||['plant','tend'].includes(m[1])&&!m[2]||m[2]&&!garden(s).includes(m[2])) return null;
    return cmd;
  },
  view(s) {
    const needed=garden(s);
    const missing=needed.filter(c=>!s.plots.some(p=>p.crop===c));
    const goal=projects[s.days%3];
    const forecast=s.weather[s.steps%3];
    const growingNow=s.plots.some(growing);
    const harvest=s.plots.some(ripe);
    const loaded=s.plots.filter(p=>p.harvested).length;
    const choices=missing.map(c=>choice('!plant '+c,'Sow '+c));
    if(loaded===2&&!s.done) choices.push(choice('!deliver','Send crates'));
    if(harvest) choices.push(choice('!harvest','Pick ripe'));
    if(growingNow) choices.push(choice('!water','Grow +1'));
    if(growingNow&&s.workers.some(w=>w.seeds)) choices.push(choice('!mulch','Seed → +2'));
    if(loaded<2&&choices.length<4) choices.push(choice('!forage',forecast==='Rain'?'Seed + rain':'Find seed'));
    const {days,steps,weather,seeds,last,target,crates,done}=s;
    const plots=s.plots.map(({label,crop,growth,harvested,quality})=>({label,crop,growth,harvested,quality}));
    const workers=s.workers.map(w=>({label:w.label,look:w.look,job:w.job,role:roles[w.job],level:workerLevel(w),
      bed:w.bed,stage:w.stage,baskets:w.baskets,seeds:w.seeds,station:w.station,from:w.from,active:w.key===s.active}));
    return {
      seconds:0,scene:{growthTarget:s.growthTarget,days,steps,weather,seeds,last,target,crates,done,plots,workers,needed,forecast,goal},
      prompt:s.done?`The ${goal} is open! ${crates} crates delivered.`:
        loaded===2?`Both crops packed. Deliver ${crates} crates to reopen the ${goal}.`:
        missing.length?`Reopen the ${goal}. Plant ${missing.join(' and ')} or forage for seeds.`:
        harvest?'Pick a ripe plot. Harvest your own crop for a bonus.':
        forecast==='Rain'?'Rain grows both fields this turn. Forage to earn a personal seed.':
          `Grow each crop to ${s.growthTarget}. Water the smallest or name a crop.`,
      stats:[`Day ${days+1}`,`Picked ${loaded}/2`,`Crates ${crates}`],
      hint:'!tend '+needed[0]+' twice on your own bed adds 2 growth and a bonus crate. Switching crop restarts it. !water adds 1. !forage finds a personal seed (2 per worker). !mulch spends it for +2 and an extra crate. Add a crop name to aim. !harvest at the target, then !deliver.',
      choices,
      actions:[...needed.filter(c=>!s.plots.some(p=>p.crop===c&&!growing(p))).map(c=>choice('!tend '+c,'My '+c+' bed')),
        ...s.plots.filter(p=>!p.harvested).flatMap(p=>ripe(p)?[choice('!harvest '+p.crop,'Pack crop')]:
        [choice('!water '+p.crop,'Grow +1'),...(s.workers.some(w=>w.seeds)?[choice('!mulch '+p.crop,'Grow +2')]:[])])],
    };
  },
  act(s,cmd,{player,legacy}) {
    if(!this.parse(s,cmd)) return {error:'Pick an open farm task.'};
    const [job,crop]=cmd.slice(1).split(' ');
    const known=s.workers.find(w=>w.key===player.key);
    const packed=s.plots.length===2&&s.plots.every(p=>p.harvested);
    if(packed!==(job==='deliver')) return {error:packed?'Time to deliver both crops.':'Pick both crops before delivery.'};
    if(job==='tend'&&s.plots.some(p=>p.crop===crop&&!growing(p)))return {error:'This crop is ready. Harvest it or tend the other crop.'};
    if(job==='plant'&&s.plots.some(p=>p.crop===crop)) return {error:'Already planted. Choose an open field.'};
    if(job==='forage'&&known?.foraged>=2) return {error:'Both seed trips used. Water or mulch a field.'};
    if(job==='mulch'&&!known?.seeds) return {error:'Find a seed with !forage first.'};
    let plot;
    if(['water','mulch','harvest'].includes(job)) {
      const possible=s.plots.filter(p=>(!crop||p.crop===crop)&&(job==='harvest'?ripe(p):growing(p)));
      plot=possible.sort((a,b)=>a.growth-b.growth+0.5*(Number(b.key===player.key)-Number(a.key===player.key)))[0];
      if(!plot) return {error:job==='harvest'?'Choose a ripe crop.':'Choose a planted, growing crop.'};
    }
    this.join(s,player);
    const w=known??s.workers.at(-1);
    if(job==='tend')plot=s.plots.find(p=>p.crop===crop);
    if(job==='plant'||job==='tend'&&!plot) {
      plot={crop,goal:s.growthTarget,label:w.label,key:w.key,growth:0,quality:0,harvested:false};
      s.plots.push(plot);
    }
    w.from=w.station;
    w.station=plot?garden(s).indexOf(plot.crop)===0?'left':'right':job==='forage'?'grove':'mill';
    w.job=job;
    s.active=w.key;
    s.target=plot?.crop??'';
    s.last=job;
    let points=1;
    let result='';
    if(job==='plant') result='Planted '+crop;
    if(plot){
      if(w.bed!==plot.crop||w.stage===2){w.bed=plot.crop;w.stage=0;}
      if(job==='tend'){
        w.stage++;
        result='Your '+crop+' bed 1/2 · Tend again';
        if(w.stage===2){
          const gain=Math.min(2,plot.goal-plot.growth);
          plot.growth+=gain;
          plot.quality++;
          w.baskets++;
          points=3;
          result=crop+' +'+gain+' · Bonus crate packed';
        }
      }else if(job==='harvest')w.stage=2;
      else if(job!=='plant')w.stage=1;
    }
    if(job==='deliver') {
      s.done=true;
      w.xp+=2;
      return {end:'won',note:`${w.label} delivered ${s.crates} crates · ${s.seeds} seeds saved`,points:2,
        legacy:{days:s.days+1,seeds:record(legacy.seeds)+s.seeds,crates:record(legacy.crates)+s.crates}};
    }
    if(job==='harvest') {
      plot.harvested=true;
      const crates=2+plot.quality;
      s.crates+=crates;
      w.harvests++;
      points=2+Number(plot.key===player.key);
      result=`${plot.crop} +${crates} crates`;
    }
    if(['water','forage','mulch'].includes(job)) {
      const rain=s.weather[s.steps++%3]==='Rain';
      if(job==='forage') {
        w.seeds++;
        w.foraged++;
        s.seeds++;
        result='Found a seed';
      } else {
        const mulch=job==='mulch';
        if(mulch) { w.seeds--; s.seeds--; plot.quality++; points++; }
        const gain=Math.min(plot.goal-plot.growth,mulch?2:1);
        plot.growth+=gain;
        result=`${plot.crop} +${gain}`;
      }
      if(rain&&s.plots.some(growing)) {
        s.last='rain';
        for(const p of s.plots.filter(growing)) p.growth++;
        if(job==='forage') points++;
        result+=' · Rain +1';
      }
    }
    w.xp+=points;
    return {note:`${w.label} · ${result} · +${points} XP`,points};
  }
};

export const games = {tavern,aquarium,farm};
