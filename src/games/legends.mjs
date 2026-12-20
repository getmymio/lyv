import {dungeon} from './dungeon.mjs';
// The ascent resolves everyone together, then moves the kill plane once.
// Never eliminate a trailing climber before their own jump has landed.
const pick=(cmd,label)=>({cmd:'!'+cmd,label});
const total=items=>items.reduce((n,p)=>n+p.points,0);
const entries=s=>Object.entries(s.members);
const list=(s,p,{choices,actions})=>[...choices,...actions];
const summit=28;
const trail=(n,side,seed)=>{
 if(n<=0||n>=summit)return 'camp';
 const m=(n*13+Math.floor(n/3)*7+side*5+seed)%11;
 return m<3?'ice':m<5?'spring':m===5?'camp':m===6?'crystal':'stone';
};
const wind=(s,t=s.t)=>[0,1,0,-1,-1,0,1,0,-1,1][(s.seed+t)%10];
const levelInfo=(s,n)=>[trail(n,0,s.seed),trail(n,1,s.seed)];
const tools=['!rope','!spikes'];
const climbs=[pick('hop','+1'),pick('vault','+2 costs 2'),pick('dash','+3 costs 4'),pick('turn','Swap and hop'),pick('rest','Recover 4')];
const hiking=[pick('rope','Catch a slip'),pick('spikes','Grip ice')];
const climber={
 individual:true,verbs:['hop','vault','dash','turn','rest','jump'],personalVerbs:['rope','spikes'],
 interactions:tools,playerChoices:list,
 create({random}){return {members:{},t:0,seed:Math.floor(10*random()),high:0,cut:0,falls:0}},
 join(s,p,{returning}={}){
   const start=Math.max(0,s.high-3);
   const m=returning||{level:start,energy:5,side:(+p.key-1)%2,gear:0,shards:0,out:false};
   s.members[p.key]=m;
   if(m.level<s.cut)m.out=true;

 },
 checkout:(s,p)=>s.members[p.key],
 leave(s,k){
   delete s.members[k];
   const crew=entries(s);
   if(crew.length&&crew.every(([,m])=>m.out))return {end:'lost',note:'The last climber left the ridge.'};
 },
 canMove:(s,p)=>!s.members[p.key]?.out,
 validPersonal:(s,cmd)=>tools.includes(cmd),
 personal(s,cmd,{player:p}){
   const m=s.members[p.key];m.gear=tools.indexOf(cmd);
   return {note:`#${p.key} equipped ${cmd.slice(1)}.`}
 },
 parse(s,cmd){
   if(/^!(hop|vault|dash)( (left|right))?$|^!(turn|rest)$/.test(cmd))return cmd;
   const match=/^!jump (\d{1,2}) (\d{1,3})$/.exec(cmd);
   if(match&&+match[1]>=20&&+match[1]<=89&&+match[2]>0&&+match[2]<=100)return cmd;
 },
 member(s,p){
   const m=s.members[p.key]; if(!m)return;
   return {role:m.out?'Fallen':m.side?'East ridge':'West ridge',level:m.level+1,detail:`Ledge ${m.level} · ${m.energy} stamina · ${m.gear?'spikes':'rope'}`};
 },
 stats(s,p){
   const m=s.members[p.key];
   return {personal:{Ledge:m.level,Stamina:m.energy,Crystals:m.shards,'Next three on your side':[1,2,3].map(n=>levelInfo(s,m.level+n)[m.side]).join(' / ')},
     shared:{Highest:s.high,'Lowest safe':s.cut,Wind:['West','Still','East'][wind(s)+1]}};
 },
 view(s){
   return {scene:{high:s.high,cut:s.cut,wind:wind(s),summit,
     ledges:Array.from({length:9},(_,i)=>levelInfo(s,i+s.cut)),
     units:entries(s).filter(([,p])=>!p.out).map(([n,m])=>({n:+n,level:m.level,side:m.side,gear:m.gear,energy:m.energy}))},
     prompt:'First to ledge 28 wins. The leader raises the red line. Below it, you fall out.',
     stats:['Peak '+s.high+'/'+summit,'Wind '+['←','·','→'][wind(s)+1],'Out '+s.falls],
     seconds:15,choices:climbs,actions:hiking,
     hint:'Add left or right to a jump. Hop +1, vault +2 for 2 stamina, dash +3 for 4. Dashes drift in wind. Spikes grip ice. Rope catches a slide. !jump 70 85 aims right at high power.'};
 },
 act(s,cmd,{responses}){
   const awards=[],landed=[];
   for(const {player,cmd:order} of responses){
     const m=s.members[player.key];if(!m||m.out)continue;
     let [move,dir,power]=order.split(' ');
     if(move==='!jump'){
       move=+power>=80?'!dash':+power>=45?'!vault':'!hop';
       dir=+dir<55?'left':'right';
     }
     const cost=move==='!dash'?4:move==='!vault'?2:0;
     if(move==='!rest'||cost>m.energy){m.energy=Math.min(6,m.energy+4);continue;}
     m.side=move==='!turn'?1-m.side:dir?Number(dir==='right'):m.side;
     if(move==='!dash'&&wind(s))m.side=Number(wind(s)>0);
     const old=m.level;
     m.level+=1+cost/2;
     m.energy=Math.min(6,m.energy-cost+Number(!cost));
     const tile=trail(m.level,m.side,s.seed);
     if(tile==='ice'&&!m.gear)m.level--;
     if(tile==='spring')m.level++;
     if(tile==='crystal'){m.shards++;m.energy=Math.min(6,m.energy+2)}
     if(tile==='camp')m.energy=6;
     // A rope also anchors the climber on the exposed final approaches.
     if(wind(s)&&cost===4&&m.gear&&tile!=='ice'&&m.level<summit)m.level--;
     m.level=Math.min(summit,m.level);
     s.high=Math.max(m.level,s.high);
     if(m.level===summit)landed.push(player.key);
     awards.push({key:player.key,points:Math.max(0,m.level-old)+Number(tile==='crystal')*3});
   }
   s.t++;s.cut=Math.max(0,s.high-7);
   let fell=0;
   for(const [,m] of entries(s))if(!m.out&&m.level<s.cut){m.out=true;fell++;}
   s.falls+=fell;
   const alive=entries(s).filter(([,m])=>!m.out);
   if(s.t>=32&&!landed.length&&alive.length>1){
     const best=Math.max(...alive.map(([,m])=>m.level));
     landed.push(...alive.filter(([,m])=>m.level===best).map(([n])=>n));
   }
   const end=landed.length?'won':s.t>=32||!alive.length?'lost':undefined;
   return {points:total(awards),awards,delay:1.15,end,winners:landed,
     note:landed.length?'Summit leaders '+landed.map(n=>'#'+n).join(' · '):end?'Storm closed the summit.':`Ledge ${s.high} · ${fell} fallen · safe from ${s.cut}`};
 }
};
export const games={climber,dungeon};
