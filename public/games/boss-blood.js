import {clamp,contactPoint} from './boss-layout.js';

// Parametric, seeded particles. Scrubbing a replay or switching to the other
// view doesn't reset an emitter or leave a stale stain in the next match.
const tau=Math.PI*2;
const gravity=2310;
const colors=['#49040e','#840616','#af0a1a','#d81b25'];
const sprays=Array.from({length:12},(_,index)=>{
  let seed=175+index*351;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const jets=Array.from({length:8},(_,j)=>({
    vx:(j===7?-.42:1)*(355+random()*721),
    vy:-894+212*j+random()*184,
    r:3.5+random()*8,
    delay:random()*.029
  }));
  const drops=Array.from({length:128},(_,i)=>{
    const j=jets[i%jets.length],spread=.3+random()*.73;
    return {
      vx:j.vx*spread+(random()-.5)*280,vy:j.vy*spread+(random()-.5)*340,
      r:1+random()**3*4.3,delay:j.delay+random()*.063,color:colors[Math.floor(random()*4)],
      floor:random()*27-4,life:1.6+random()*1.38
    };
  });
  return {jets,drops};
});

// The room moves a shot from flights to events on landing. Keep one clock
// anchored at the locked point of contact, including after the boss moves.
function forHits(c,f,b,floor){
  const seen=new Set();
  c.save();
  c.globalCompositeOperation='source-over';
  for(const shots of [b.events,f.active])for(const shot of shots){
    if(!shot.contact||shot.resolved===false||shot.value!==0||seen.has(shot.id))continue;
    const age=(f.t-shot.contactAt)/1000;
    if(!(age>=0&&age<(floor?3:1.45)))continue;
    seen.add(shot.id);
    const {x,y}=contactPoint(f,shot);
    const side=shot.side??(shot.n%2?-1:1);
    const power=shot.result==='guard'?.54:shot.result==='parry'?.76:1;
    const spray=sprays[shot.id%sprays.length];
    c.save();
    c.translate(x,y);
    c.scale(side,1);
    const ground=f.boxer.ground-y;
    if(!floor&&age<.29)jets(c,spray,power,age,ground);
    particles(c,spray,power,age,ground,floor);
    c.restore();
  }
  c.restore();
}

// Turning streams break apart behind the leading drops as the body flies.
function jets(c,spray,power,age,ground){
  for(const j of spray.jets){
    const t=age-j.delay;
    if(t<=0||t>=.245)continue;
    const vx=j.vx*power,vy=j.vy*power;
    const tail=t*clamp((t-.024)/.24);
    const x=vx*t,y=vy*t+gravity*t*t*.5;
    if(y>ground)continue;
    const x0=vx*tail,y0=vy*tail+gravity*tail*tail*.5;
    const r=j.r*power*(1-t/.245);
    const bend=gravity*(t-tail)**2*.25;
    const mx=(x+x0)/2,my=(y+y0)/2-bend;
    c.fillStyle='#6d0211';
    c.beginPath();c.moveTo(x0,y0);
    c.quadraticCurveTo(mx,my-1.8*r,x,y-r*.65);
    c.quadraticCurveTo(x+r*1.9,y,x,y+r*.85);
    c.quadraticCurveTo(mx,my+1.7*r,x0,y0);c.fill();
    c.strokeStyle='#cf111f';
    c.lineWidth=r*.7;
    c.beginPath();c.moveTo(x0,y0);
    c.quadraticCurveTo(mx,my-r,x,y-.49*r);c.stroke();
  }
}

function particles(c,spray,power,age,ground,floor){
  for(const d of spray.drops){
    const t=age-d.delay;
    if(t<=0||age>d.life)continue;
    const vx=d.vx*power,vy=d.vy*power;
    const y=vy*t+gravity*.5*t*t,land=ground+d.floor;
    const r=d.r*power;
    if(y>=land){
      if(!floor)continue;
      const when=(Math.sqrt(vy*vy+2*gravity*Math.max(0,land))-vy)/gravity;
      const x=vx*when,spread=1+clamp((t-when)*14)*1.9;
      c.globalAlpha=.89*clamp((d.life-age)*1.7);
      c.fillStyle=d.r<3?'#4d0410':'#831020';
      c.beginPath();c.ellipse(x,land,r*spread,r*.55,.04,0,tau);c.fill();
      if(r>3.8){c.fillStyle='#de4751';c.fillRect(x-r,land-1,r*1.5,.85);}
    }else if(!floor){
      const x=vx*t,dy=vy+gravity*t;
      const axis=Math.atan2(dy,vx);
      const len=r+.012*Math.hypot(vx,dy)*clamp(1-t*1.6);
      c.fillStyle=d.color;
      c.beginPath();c.ellipse(x,y,len,r,axis,0,tau);c.fill();
      if(r>3.6){c.fillStyle='#fa5c4a';c.fillRect(x-r*.6,y-r*.72,r*.92,1.3);}
    }
  }
}

// A second, low splash under the actual body grounds the knockout. Keep the
// stain on the floor behind the crowd, out of the HUD and the fighter pass.
export function bloodFloor(c,f,b){
  forHits(c,f,b,true);
  for(const p of f.markers){
    const elapsed=p.death-500;
    if(p.death==null||elapsed<0||(!p.finalKO&&elapsed>=650))continue;
    const {x,y,size}=p.landing??p;
    c.save();c.translate(x+15*p.side,y+33*size);
    c.scale(p.side*size,size);
    c.globalAlpha=p.finalKO?1:clamp((650-elapsed)/220);
    const spread=Math.sqrt(clamp(elapsed/255));
    if(spread>0){
      c.scale(spread,spread);
      const dots=sprays[p.n%sprays.length].drops;
      for(let i=0;i<30;i++){
        const d=dots[i];
        c.fillStyle=d.r>2.4?'#500211':'#840716';
        c.beginPath();c.ellipse(8+d.vx*.058,d.floor*.43-4,d.r*4,d.r*1.29,0,0,tau);c.fill();
      }
      c.fillStyle='#c32026';c.fillRect(11,-3,19,1);c.fillRect(-10,2,13,1);
    }
    c.restore();
  }
}
export function bloodSpray(c,f,b){
  forHits(c,f,b,false);
  // A short fan at the first floor contact, independent of the body bounce.
  for(const p of f.markers){
    if(p.death==null||p.death<500||p.death>766||!p.landing)continue;
    const {x,y,size}=p.landing,age=(p.death-500)/1000;
    const dots=sprays[p.n%sprays.length].drops;
    c.save();c.translate(x,y+31*size);c.scale(p.side*size,size);
    for(let i=0;i<34;i++){
      const d=dots[i],t=age-d.delay*.38;
      if(t<=0)continue;
      const vx=.51*d.vx-95,dy=1150*t-133-d.r*24;
      if(dy>=0)continue;
      c.fillStyle=d.color;
      c.beginPath();c.ellipse(vx*t,dy*t,1.2*d.r,.64*d.r,Math.atan2(dy,vx),0,tau);c.fill();
    }
    c.restore();
  }
}
