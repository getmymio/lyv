import {ink} from './tower-city.js';
import {fitName,identity} from './nameplates.js';

const mint='#80f4d6',red='#ff684c',warning='#ffbf61',paper='#fff3d5',muted='#92b1bd',night='#060d19';
const two=n=>String(n).padStart(2,'0');
const mono='Consolas, "Courier New", monospace';
const sans='"Segoe UI", Arial, sans-serif';

function type(c,string,x,y,size,color,align='left',limit=2000,font=sans){
  c.font='bold '+Math.round(size)+'px '+font;
  c.textBaseline='middle';c.textAlign=align;c.fillStyle=color;
  c.fillText(string,Math.round(x),Math.round(y),limit);
}
function heart(c,x,y,k,color){
  const {rect}=ink(c);
  for(const [i,row] of ['0110110','1111111','1111111','0111110','0011100','0001000'].entries())
    for(let j=0;j<7;j++)if(row[j]==='1')rect(x+j*k,y+k*i,k,k,color);
}

export function roomLabel(c,room,cell){
  const {x,y,width:w,height:h}=cell;
  const compact=w<235||h<124;
  const size=Math.round(Math.min(31,Math.max(15,Math.min(h*.113,w*.076))));
  const doomed=room.danger>=room.door+room.hp;
  const exposed=room.danger>room.door;
  const tint=room.infected?'#ff8060':room.marked?'#ffffff':doomed?red:exposed?warning:mint;
  const dx=Math.round(w*.045),ty=Math.round(Math.max(h*.1,size*.66+3));
  const {rect}=ink(c);
  c.save(); c.translate(x,y);
  const who=identity(room.n,{label:room.name});
  const alias=fitName(who,size,w*.82).text;
  const nameX=dx+size*1.75;
  rect(dx,ty-size*.57,size*1.44,size*1.13,tint);
  type(c,two(room.id),dx+size*.715,ty+1,size,night,'center',size*1.35,mono);
  if(alias)type(c,alias,nameX,ty,size,paper,'left',w*.758-nameX);
  if(room.infected){
    // Raking claw marks also identify the turned side without colour.
    for(let j=0;j<3;j++)for(let z=0;z<size;z++)
      rect(w*.82+j*size*.37-z*.37,ty-size*.41+z,size*.23,1,red);
  }else if(room.danger){
    const x1=w*.855;
    type(c,'×'+room.danger,x1,ty+1,size+1,exposed?red:muted,'center',w*.21,mono);
    if(exposed){
      rect(w*.78,ty+size*.65,w*.15,2,doomed?red:warning);
      rect(w*.79,h*.244,w*.09,Math.max(2,h*.028),red);
    }
  }
  const job=room.job.toUpperCase()+(room.target?' '+room.target:'');
  const lower=h-Math.max(size*.63+4,h*.085);
  const small=Math.max(13,Math.round(size*.8));
  const k=Math.max(2,Math.floor(size*.136));
  if(room.infected){
    type(c,job,dx,lower,small+1,'#ff9a74','left',w*.55,mono);
    type(c,'CH'+room.channel,w-dx,lower,small,muted,'right',w*.29,mono);
  }else{
    heart(c,dx,lower-3*k,k,room.hp===1?red:'#ff9a8a');
    type(c,room.hp,dx+8*k,lower+1,small+1,paper,'left',20,mono);
    const p=dx+9*k+small*1.14;
    rect(p,lower-small*.31,small*.73,small*.67,warning);
    rect(p+1,lower-small*.18,small*.67,2,night);
    type(c,room.supplies,p+small*.85,lower+1,small+1,paper,'left',22,mono);
    const margin=compact?4:10;
    const display=room.jammed?'JAM':job;
    type(c,display,w-dx,lower+1,small+1,room.jammed?red:mint,'right',w-dx-p-small*1.6-margin,mono);
  }
  c.restore();
}

function broadcast(c,v,w,tall){
  const {rect,grad}=ink(c),s=v.scene.tower;
  const width=tall?318:466,x=tall?372:610;
  const y=tall?62:43;
  grad(0,0,w,tall?162:100,'#050b16','#080e1bd4','#060b1600');
  const marker=tall?26:37;
  rect(marker,y-13,6,27,red);rect(marker+10,y-20,6,41,red);rect(marker+20,y-8,6,16,red);
  type(c,'DEAD AIR',marker+41,y-3,tall?34:42,paper,'left',tall?152:208,'Impact,Arial');
  const titleWidth=Math.min(tall?152:208,c.measureText('DEAD AIR').width);
  type(c,'TOWER',marker+52+titleWidth,y-3,tall?34:42,'#ff7758','left',tall?120:152,'Impact,Arial');
  const small=tall?21:23;
  type(c,'RADIO',x,y-9,small,mint,'left',110,mono);
  type(c,s.power+'%',x+width,y-9,small+6,paper,'right',100,mono);
  const step=width/32;
  for(let i=0;i<32;i++){
    rect(x+i*step,y+11,step-2,10,'#334957');
    const fill=Math.min(1,Math.max(0,32*s.power/100-i));
    if(fill)rect(x+step*i,y+11,(step-2)*fill,10,mint);
  }
  const count=tall?31:34;
  const clock=two(Math.floor(s.seconds/60))+':'+two(s.seconds%60);
  type(c,clock,w-marker,y-5,count+7,s.seconds<=30?red:paper,'right',164,mono);
  type(c,'BLACKOUT',w-marker,y+23,small-4,muted,'right',150,mono);
  const attack=tall?807:1480;
  type(c,s.threat.toUpperCase(),attack,y-10,small,warning,'center',tall?195:270,mono);
  type(c,s.outcome?'WAVE '+s.wave+'/8':('W'+s.wave+'/8  '+two(s.attackIn)+'s'),attack,y+17,small+3,paper,'center',tall?189:230,mono);
  if(tall){
    type(c,s.survivors+' ALIVE    '+s.infected+' TURNED',marker+40,y+34,19,muted,'left',278,mono);
  }else{
    type(c,s.survivors+' ALIVE',w*.638,y-8,23,mint,'center',160,mono);
    type(c,s.infected+' TURNED',w*.638,y+16,20,'#ff9379','center',160,mono);
  }
}

function orders(c,s,w,h,tall){
  const height=tall?83:48,{rect}=ink(c);
  const at=h-height;
  rect(0,at,w,height,night);
  rect(0,at,w,2,'#355463');
  const people=s.rooms.filter(m=>!m.infected);
  const wounded=people.find(m=>m.hp===1);
  const target=people.find(m=>m.danger>=m.door+m.hp)||people.find(m=>m.danger>m.door)||people.find(m=>m.door<2)||people[0];
  const live=[s.rooms.length<99?'!join':'!radio','!power','!board','!search',
    ...(people.length>1&&target.door<2?['!cover '+target.id]:[]),
    ...(wounded?[people.length>1?'!heal '+wounded.id:'!heal']:[]),'!me'];
  const turned=s.huntWave?['HUNT WAVE '+s.huntWave,...s.huntOrders]:['HUNT · FINAL WAVE LOCKED'];
  const row=(cmds,y,left,right,tone,cap)=>{
    const gap=2.45;
    const scale=(right-left)/(cmds.join('').length+(cmds.length-1)*gap);
    let x=left;
    for(const cmd of cmds){
      type(c,cmd,x,y,Math.min(cap,scale*1.66),cmd==='!join'?paper:tone,'left',scale*cmd.length,mono);
      x+=scale*(cmd.length+gap);
    }
  };
  if(!s.rooms.length){
    type(c,'!board   ·   !power   ·   !search   ·   !me',w/2,at+height*.52,tall?31:26,mint,'center',w*.91,mono);
    return;
  }
  if(tall){
    row(live,at+22,31,w-31,mint,31);
    if(s.infected)row(turned,at+62,w*.13,w*.87,'#ff8c6a',30);
    else type(c,'×  incoming hits     ♥  health     ▣  supplies',w/2,at+62,23,muted,'center',w*.93,mono);
  }else{
    row(live,at+25,44,1150,mint,28);
    if(s.infected)row(turned,at+25,1220,w-44,'#ff8c6a',28);
    else type(c,'×  incoming hits   ♥  health   ▣  supplies',w-44,at+25,22,muted,'right',647,mono);
  }
}

function standby(c,v,w,h,tall){
  const {rect,glow,grad}=ink(c);
  const s=v.scene.tower;
  const pause=v.phase==='paused',ended=v.phase==='ended',sent=s.outcome==='sent';
  const survived=s.rooms.filter(m=>!m.infected);
  const top=list=>list.slice().sort((a,b)=>b.survivorPoints-a.survivorPoints)[0];
  const most=sent?top(survived):s.rooms.filter(m=>m.infected&&m.infectedPoints>0).sort((a,b)=>b.infectedPoints-a.infectedPoints)[0];
  const banner=ended?(sent?'SIGNAL RECEIVED':s.outcome==='blackout'?'BLACKOUT':s.outcome==='infected'?'TOWER LOST':'OFF AIR'):pause?'PAUSED':'DEAD AIR';
  const sub=ended?(sent?s.survivors+' rescued':s.power+'% sent  /  '+s.infected+' turned'):pause?'Broadcast on hold':'TOWER';
  const tint=sent||pause?mint:'#ff664b';
  const mid=h*.48;
  grad(0,0,w,h,'#050b1800','#03091570','#030714e6','#03091588','#050b1800');
  glow(w/2,mid,440,tint+'26',.5);
  type(c,banner,w/2,mid-60,ended?119:154,paper,'center',w*.83,'Impact, Arial');
  type(c,sub,w/2,mid+78,ended||pause?44:112,tint,'center',w*.88,ended||pause?mono:'Impact, Arial');
  if(!ended&&!pause){
    for(const f of [-1,1])for(let i=0;i<4;i++)
      rect(w/2+f*(222+i*28),mid+56-i*11,13,44+i*22,tint);
  }
  const msg=ended?(most?'#'+two(most.id)+' '+most.name+'   /   '+(sent?most.survivorPoints+' survival pts':most.infectedPoints+' hunt pts'):''):
    pause?'':'Send the distress call before the city goes dark.';
  type(c,msg,w/2,mid+200,31,paper,'center',w*.89);
  if(!ended&&!pause)type(c,'!join  /  CLAIM A FLAT',w/2,mid+270,39,mint,'center',w*.85,mono);
}

export function hud(c,v,l){
  const {tall}=l,w=tall?1080:1920,h=tall?1920:1080;
  const s=v.scene.tower;
  c.clearRect(0,0,w,h);
  for(const room of s.rooms)roomLabel(c,room,l.cells[room.id-1]);
  if(s.rooms.length)broadcast(c,v,w,tall);
  if(v.phase==='ended'||v.phase==='paused'||!s.rooms.length)standby(c,v,w,h,tall);
  if(v.phase==='open')orders(c,s,w,h,tall);
}
