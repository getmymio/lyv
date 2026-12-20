// Pivots are in model coordinates with the feet at zero. Each limb turns
// about its own joints in 3D. Both faces share the same bone influences.
const {sin,abs,max,min}=Math;
function smooth(start,end,t){
 const u=max(0,min(1,(t-start)/(end-start)));
 return u*u*(3-2*u);
}
const pulse=(t,start,peak,end)=>smooth(start,peak,t)*(1-smooth(peak,end,t));
const joint=(name,parent,x,y)=>({name,parent,x,y});

// Blend from the root towards the extremities. Only called while binding
// the model. Four influences keep the skin usable by both renderers.
function skin(...layers){
 const result=[];
 let remaining=1;
 for(let i=layers.length-1;i>=0&&remaining>0;i-=2){
   const weight=remaining*layers[i];
   if(weight>0)result.push([layers[i-1],weight]);
   remaining-=weight;
 }
 if(remaining>0)result.push([0,remaining]);
 if(result.length<=4)return result;
 result.sort((a,b)=>b[1]-a[1]);result.length=4;
 const sum=result.reduce((s,b)=>s+b[1],0);
 for(const b of result)b[1]/=sum;
 return result;
}

const arachnid={
 bones:[
   joint('thorax',0,0,.46),joint('abdomen',1,.06,.61),
   joint('left hip',1,-.09,.51),joint('left knee',3,-.3,.46),
   joint('right hip',1,.09,.51),joint('right knee',5,.28,.46),
   joint('left rear legs',1,-.1,.58),joint('right rear legs',1,.11,.6),
   joint('left fang',1,-.04,.45),joint('right fang',1,.035,.45)
 ],
 weights(x,y){
   const side=Number(x>0),d=abs(x);
   const legs=smooth(.12,.22,d)*smooth(.84,.53,y);
   const front=legs*smooth(.64,.39,y)*smooth(.5,.325,d);
   return skin(1,1,2,smooth(.54,.79,y),7+side,legs,3+2*side,front,
     4+2*side,front*smooth(.52,.28,y),9+side,smooth(.49,.36,y)*smooth(.16,.085,d));
 },
 pose(b,{t,breath,hit,wind,strike,fall}){
   const hop=wind*.058+hit*.027;
   b[1].position.y+=hop-.049*strike-.15*fall;
   b[1].rotation.x=.055*breath+.12*wind-.17*strike;
   b[2].rotation.set(.12*breath+.26*hit,.16*strike,.05*breath);
   for(const s of [0,1]){
     const sign=s?1:-1,scuttle=sin(5*t+3*s)*.085;
     b[3+2*s].rotation.set(scuttle-.22*wind,sign*(-.11-.28*strike),sign*(scuttle+.16*wind+.38*fall));
     b[4+2*s].rotation.set(.29*wind-.12*strike,0,sign*(.18*strike-scuttle-.61*fall));
     b[7+s].rotation.set(-scuttle,sign*(.18+.08*breath),sign*scuttle);
     b[9+s].rotation.set(-.18*wind,0,sign*(.08*breath+.18*wind-.13*strike));
   }
 }
};

const wyrm={
 bones:[
   joint('coil',0,-.06,.23),joint('neck',1,.16,.59),joint('skull',2,.067,.79),
   joint('jaw',3,-.14,.68),joint('tail',0,.16,.28)
 ],
 weights(x,y){
   const head=smooth(.44,.7,y)*smooth(.18,-.02,x);
   const chin=smooth(-.1,-.23,x)*smooth(.74,.57,y)*smooth(.4,.49,y);
   const tail=smooth(.12,.31,x)*smooth(.66,.44,y);
   return skin(1,smooth(.17,.45,y),2,smooth(.48,.77,y),3,head,4,chin,5,tail);
 },
 pose(b,{t,breath,hit,wind,strike,fall}){
   const sway=sin(t*1.72);
   b[1].rotation.set(.045*breath+.15*strike,.08*sway,.068*sway-.16*wind+.17*strike-.41*fall);
   b[2].rotation.set(-.06*breath-.17*wind+.17*strike,.1*breath,.16*hit+.08*wind-.13*strike);
   b[3].rotation.set(.07*breath,-.12*sway,.09*breath-.25*wind+.27*strike);
   b[4].rotation.set(.1*strike,0,.065*breath+.29*wind-.19*strike);
   b[5].rotation.set(.11*sway,.28*breath,.12*breath-.21*strike);
 }
};

const golem={
 bones:[
   joint('torso',0,0,.39),joint('helm',1,-.045,.76),
   joint('left shoulder',1,-.213,.737),joint('left elbow',3,-.346,.57),
   joint('right shoulder',1,.194,.71),joint('right elbow',5,.336,.44)
 ],
 weights(x,y){
   const arm=x<0?3:5;
   const knuckles=smooth(.53,.28,y);
   const limb=(x<0?smooth(.176,.31,-x):smooth(.15-.102*knuckles,.29-.147*knuckles,x))*smooth(.9,.68,y);
   return skin(1,smooth(.27,.53,y),2,smooth(.54,.71,y)*smooth(.25,.115,abs(x)),
     arm,limb,arm+1,limb*smooth(x<0?.64:.54,x<0?.43:.28,y));
 },
 pose(b,{t,breath,hit,wind,strike,fall}){
   const rock=sin(t*1.6);
   b[1].rotation.set(.038*breath+.19*hit-.12*wind+.18*strike+.32*fall,.062*rock-.12*wind+.09*strike,.05*rock);
   b[1].position.y+=.014*breath-.042*strike-.09*fall;
   b[2].rotation.set(.085*breath-.26*hit+.14*strike,-.08*rock,0);
   // The far fist braces while the front arm lifts and smashes down.
   b[3].rotation.set(.08*rock+.19*wind,-.09*breath,.11*wind-.09*strike);
   b[4].rotation.x=.13*breath-.25*wind;
   b[5].rotation.set(-.068*rock+.26*wind-.06*strike,-.16*wind,.092*wind-.04*strike);
   b[6].rotation.set(-.13*breath+.36*wind-.17*strike,-.22*wind,.22*wind);
 }
};

const wraith={
 bones:[
   joint('mantle',0,.066,.526),joint('hood',1,.084,.734),
   joint('left sleeve',1,-.03,.685),joint('left hand',3,-.157,.52),
   joint('right sleeve',1,.182,.71),joint('right hand',5,.301,.661),
   joint('train',0,.125,.46),joint('hem',7,.04,.242)
 ],
 weights(x,y){
   const left=smooth(.03,-.148,x)*smooth(.8,.68,y);
   const right=smooth(.148,.28,x)*smooth(.45,.63,y);
   const train=smooth(.52,.23,y)*smooth(-.3,-.062,x+y*.42);
   return skin(1,smooth(.28,.66,y),2,smooth(.673,.827,y),
     3,left,4,left*smooth(.61,.43,y),5,right,6,right*smooth(.238,.345,x),
     7,train,8,smooth(.36,.14,y));
 },
 pose(b,{t,breath,hit,wind,strike,fall}){
   const sway=sin(2.1*t);
   b[0].position.y+=(.05+.047*breath+.046*wind)*(1-fall);
   b[1].rotation.set(.11*breath+.19*hit,.18*sway,-.05*sway-.19*wind+.16*strike);
   b[2].rotation.set(.1*sway+.19*strike,-.12*sway,.13*breath);
   b[3].rotation.set(.2*breath-.43*strike,-.11*breath,-.1*sway-.3*wind+.15*strike);
   b[4].rotation.set(.15*sway,.13*sway,.13*breath-.23*strike);
   b[5].rotation.set(-.14*sway,.14*breath,.15*breath+.25*wind-.19*strike);
   b[6].rotation.set(.16*breath,-.37*strike,.19*sway);
   b[7].rotation.set(.18*sway,.14*breath,.15*sin(2.1*t-.6));
   b[8].rotation.set(.16*breath,.28*sway,.19*sin(2.1*t-1.4));
 }
};

const dragon={
 bones:[
   joint('chest',0,-.047,.328),joint('neck',1,-.044,.49),
   joint('head',2,.084,.686),joint('jaw',3,.179,.625),
   joint('left wing',1,-.11,.57),joint('left spar',5,-.26,.765),
   joint('right wing',1,.136,.608),joint('right spar',7,.278,.785),
   joint('tail',0,.31,.261),joint('tail tip',9,.086,.088),
   joint('claw',1,-.142,.412)
 ],
 weights(x,y){
   const side=x<0?5:7,d=abs(x);
   // Leave the muzzle in front of the right wing, the foreleg in front of
   // the left, and the low curl of the tail independent of the chest.
   const wing=smooth(.42,.68,y+.35*d)*smooth(x<0?.073:.184,x<0?.228:.379,d+.64*max(0,y-.67));
   const chin=smooth(.11,.23,x)*smooth(.33,.27,x)*smooth(.464,.535,y)*smooth(.68,.56,y);
   const tail=smooth(.267,.163,y)*smooth(-.28,-.168,x);
   return skin(1,smooth(.23,.46,y),2,smooth(.43,.65,y),
     3,smooth(.54,.68,y)*smooth(-.09,.09,x),side,wing,side+1,wing*smooth(.213,.427,d),
     4,chin,9,tail,10,tail*smooth(.22,-.032,x),11,smooth(-.12,-.26,x)*smooth(.54,.316,y));
 },
 pose(b,{t,breath,hit,wind,strike,fall}){
   const flap=sin(t*2.83),tip=sin(t*2.83-.72);
   b[1].position.y+=.016*flap+.048*wind-.046*strike-.11*fall;
   b[1].rotation.set(.061*breath+.13*hit,-.056*breath,.046*breath+.08*wind-.079*strike);
   b[2].rotation.set(-.07*breath+.08*strike,.12*breath,.07*breath+.18*wind-.18*strike-.28*fall);
   b[3].rotation.set(.05*breath-.18*hit,.09*flap,.067*flap+.17*hit+.138*wind-.116*strike);
   b[4].rotation.set(.082*breath,0,-.086*breath-.18*wind-.31*strike);
   for(const i of [5,7]){
     const sign=i===5?-1:1;
     b[i].rotation.set(.11*flap,sign*(.32+.23*flap-.22*wind+.21*strike),
       sign*(.114*flap+.15*wind-.19*strike-.37*fall));
     b[i+1].rotation.set(.13*tip,sign*(.15+.15*tip+.19*strike),sign*(.11*tip-.21*strike));
   }
   b[9].rotation.set(.09*breath,.14*sin(2.34*t),.064*flap-.092*wind+.069*strike);
   b[10].rotation.set(.14*flap,.31*sin(2.34*t-.8),.102*tip-.12*strike);
   b[11].rotation.set(-.07*flap-.23*wind,.08*breath,.073*wind-.084*strike);
 }
};

const creatures={Arachnid:arachnid,Wyrm:wyrm,Golem:golem,Wraith:wraith,Dragon:dragon};
export function creatureRig(kind){
 const rig=creatures[kind];
 if(!rig)return null;
 return {
   bones:[{name:'root',parent:-1,x:0,y:0,z:0},...rig.bones],
   weights:rig.weights,
   pose(b,time,{phase=Infinity,index=0,hit,attack,danger,blocked,dead}={}){
     const fall=dead?smooth(.73,1.53,phase):0;
     // Freeze idle cycles at the instant of defeat, even on very long runs.
     const t=dead&&!Number.isFinite(phase)?0:time+index*1.69-(dead?max(0,phase-.73):0);
     const breath=sin(t*2.46)*(danger?1.2:1);
     const recoil=hit?pulse(phase,.62,.743,.997):0;
     const effort=dead?0:blocked?.36:attack?(danger||attack>=4?1:.76):0;
     const wind=effort*pulse(phase,.791,.99,1.146);
     const strike=effort*pulse(phase,.992,1.15,1.572);
     b[0].position.y+=.035*recoil-.033*strike;
     b[0].rotation.set(-.114*recoil-.54*fall,.065*recoil,.051*recoil+.52*fall);
     rig.pose(b,{t,breath,hit:recoil,wind,strike,fall});
   }
 };
}
