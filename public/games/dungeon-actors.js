// Landmarks are in one 360 px atlas cell, measured on the left-facing hero.
// All outfits share a skeleton. Mirroring happens above the entire rig.
const joints=[
 ['root',-1],['hips',0],['chest',1],['head',2],
 ['arm',2],['elbow',4],['grip',5],['offArm',2],['offHand',7],
 ['leg',1],['knee',9],['rearLeg',1],['rearKnee',11],['mantle',2]
];
const landmarks={
 warden:[[188,174],[189,151],[182,95], [136,74],[111,113],[96,146],[237,87],[250,133], [160,169],[123,216],[217,169],[259,234],[212,91]],
 seeker:[[168,166],[172,145],[157,97], [123,81],[95,120],[69,148],[202,92],[257,145], [147,164],[109,221],[193,172],[226,223],[193,76]],
 mender:[[194,171],[185,143],[178,89], [155,98],[131,121],[97,136],[208,99],[255,143], [165,174],[133,236],[209,174],[248,246],[208,146]],
 ranger:[[204,177],[193,156],[189,96], [187,115],[132,144],[69,170],[197,108],[177,104], [183,174],[147,219],[223,175],[267,239],[220,112]]
};
function ramp(lo,hi,t){
 const f=Math.min(1,Math.max(0,(t-lo)/(hi-lo)));
 return f*f*(3-2*f);
}
function pulse(t,start,peak,hold,end){
 return ramp(start,peak,t)*ramp(end,hold,t);
}

// Opaque ornament between a blade and a knee must not join the bones.
// Give the upgraded outfits the same clearance as the starter models.
// Split only the affected faces when building a skin, never during a pose.
function edge(role,y){
 return role==='warden'?Math.max(213-.64*y,193-.55*y):Math.max(59,207-.71*y);
}
const secondEdge=y=>230+.64*(y-143);
function separateBlades(role,geometry,path){
 if(path==='base'||(role!=='warden'&&role!=='seeker'))return;
 const vertices=geometry.getAttribute('position'),faces=geometry.index.array;
 const sections=new Uint8Array(vertices.count);
 for(let i=0;i<vertices.count;i++){
   const x=vertices.getX(i)*360+180,y=(1-vertices.getY(i))*360;
   const joint=y<121||y>(role==='warden'?292:262)||(role==='seeker'&&x>180&&y<145);
   if(joint)sections[i]=3;
   else if(x<edge(role,y))sections[i]=1;
   else if(role==='seeker'&&x>secondEdge(y))sections[i]=2;
 }
 const body=[];
 for(let i=0;i<faces.length;i+=3){
   const a=faces[i],b=faces[i+1],c=faces[i+2];
   const connectsJoint=sections[a]===3||sections[b]===3||sections[c]===3;
   const samePiece=sections[a]===sections[b]&&sections[b]===sections[c];
   if(connectsJoint||samePiece)body.push(a,b,c);
 }
 geometry.setIndex(body);
}

// Bind once per mesh. Assign the weapon and its hand together, then the
// overlapping arms, clothing and legs. Front and back share each influence.
function binding(role){
 const [hip,,neck,shoulder,elbow,hand,far,farHand,,knee,,rear]=landmarks[role];
 return (u,v)=>{
   const x=u*360+180,y=(1-v)*360;
   const p=[];
   let free=1;
   function cover(joint,mask){
     const w=free*mask;
     if(w>.0001){p.push([joint,w]);free-=w;}
   }
   const arms=ramp(49,85,y)*ramp(223,158,y);
   if(role==='ranger'){
     // Keep the bow rigid at the grip and feather the tip across the greave.
     const bowEdge=y<130?112-.08*y:Math.min(112,100+.2*(y-130));
     cover(6,ramp(bowEdge+21,bowEdge-10,x)*ramp(277,204,y));
     cover(8,ramp(125,154,x)*ramp(212,180,x)*ramp(78,103,y)*ramp(145,117,y));
     cover(5,ramp(187,110,x)*arms*ramp(215,157,y));
   }else if(role==='mender'){
     const shaft=45+.376*y;
     cover(6,Math.max(ramp(146,126,x)*ramp(152,86,y),ramp(54,12,Math.abs(x-shaft))*ramp(233,163,y)));
     cover(5,ramp(164,124,x)*arms);
   }else{
     // Keep the long blade clear of the leading leg.
     const seam=edge(role,y);
     const blade=role==='warden'?ramp(298,286,y):ramp(246,228,y);
     cover(6,ramp(seam+2,seam-2,x)*ramp(105,hand[1]+3,y)*blade);
     cover(5,ramp(elbow[0]+46,elbow[0]+8,x)*ramp(38,93,y)*ramp(194,147,y));
   }
   if(role==='warden'){
     cover(8,ramp(160+.65*(y-130),224+.65*(y-130),x)*ramp(37,117,y));
   }else if(role==='seeker'){
     cover(13,ramp(176,245,x)*ramp(71+.64*(x-158),28+.64*(x-158),y));
     cover(8,ramp(secondEdge(y)-4,secondEdge(y)+3,x)*ramp(68,148,y));
   }else if(role==='mender'){
     cover(8,ramp(farHand[0]-33,farHand[0]+12,x)*ramp(73,136,y)*ramp(242,159,y));
   }
   cover(3,ramp(83,44,Math.abs(x-neck[0]))*ramp(126,70,y));
   cover(4,ramp(shoulder[0]+42,shoulder[0]-12,x)*arms);
   cover(7,ramp(far[0]-25,far[0]+30,x)*arms);
   if(role==='mender'||role==='ranger')cover(13,ramp(far[0]+10,far[0]+85,x)*ramp(75,173,y));
   cover(2,ramp(192,126,y));
   const legs=ramp(hip[1]-35,hip[1]+48,y);
   const split=ramp(hip[0]+41,hip[0]-41,x);
   const nearKnee=ramp(knee[1]-32,knee[1]+28,y);
   const farKnee=ramp(rear[1]-32,rear[1]+28,y);
   const legShare=free*legs;
   p.push([9,legShare*split*(1-nearKnee)],[10,legShare*split*nearKnee],
     [11,legShare*(1-split)*(1-farKnee)],[12,legShare*(1-split)*farKnee],[1,free*(1-legs)]);
   return p; // The shared skin binder retains the four strongest joints.
 };
}

// A pose is additive in local joint space. Wind-up and contact use different
// curves so a heavy shield, a pair of knives and a bow have distinct timing.
function rotate(bone,x,y,z){
 bone.rotation.x+=.65*x;bone.rotation.y+=.74*y;bone.rotation.z+=.68*z;
}
const attacks={
 warden([,,chest,,arm,elbow,grip,offArm,offHand],t,skill){
   const wind=pulse(t,.03,.3,.34,.55),hit=pulse(t,.32,.55,.63,.98);
   rotate(chest,.09*hit,.31*wind-.27*hit,.13*hit-.11*wind);
   if(skill){
     rotate(offArm,.12*wind,-.1*hit,.12*wind-.07*hit);
     rotate(offHand,-.14*hit,.16*hit,.08*hit);
     rotate(elbow,.16*wind,.18*wind,-.25*wind);
   }else{
     rotate(arm,.16*hit,.2*wind-.19*hit,-.27*wind+.09*hit);
     rotate(elbow,-.23*wind,.32*hit,-.34*wind+.23*hit);
     rotate(grip,.18*hit,.2*wind,-.32*wind+.11*hit);
   }
 },
 seeker([,,chest,,arm,elbow,grip,offArm,offHand,,,,,mantle],t,skill){
   const wind=pulse(t,.06,.25,.33,.52),cut=pulse(t,.35,.53,.55,.79);
   const second=pulse(t,.48,.69,.73,1);
   rotate(chest,.14*cut,.3*wind-.32*cut+.21*second,.16*cut-.08*second);
   rotate(arm,.15*cut,-.3*wind+.24*cut,-.18*wind+.22*cut);
   rotate(elbow,-.2*cut,.31*cut,-.35*wind-.18*cut);
   rotate(grip,-.14*cut,-.16*cut,-.24*wind+.42*cut);
   rotate(offArm,-.22*wind,.28*wind-.35*second,.24*wind-(skill?.49:.27)*second);
   rotate(offHand,.2*second,-.25*second,.29*wind-.28*second);
   rotate(mantle,.12*second,-.28*cut,.16*wind-.22*second);
 },
 mender([,,chest,head,arm,elbow,grip,offArm,offHand],t,skill){
   const lift=pulse(t,.02,.34,.41,.63),cast=pulse(t,.37,.55,.72,1.04);
   rotate(chest,.13*cast,-.23*lift+.16*cast,-.15*lift+.11*cast);
   rotate(arm,.2*lift,-.25*lift+.19*cast,-.18*lift+.09*cast);
   rotate(elbow,-.12*cast,.21*cast,.06*lift);
   rotate(grip,.09*cast,-.08*lift,.09*lift-.13*cast);
   rotate(offArm,-.12*cast,-.24*cast,(skill?.52:.25)*cast);
   rotate(offHand,-.11*lift,.22*cast,.21*cast);
   rotate(head,-.2*lift,.11*cast,-.09*cast);
 },
 ranger([,,chest,,arm,elbow,grip,offArm,offHand,,,,,mantle],t,skill){
   const pull=pulse(t,.02,.35,.46,.56);
   const release=pulse(t,.45,.55,.58,.86)+(skill?.64*pulse(t,.62,.73,.76,.98):0);
   rotate(chest,-.08*pull,.3*pull-.14*release,-.12*pull+.07*release);
   rotate(arm,.11*release,-.18*pull,-.14*pull+.12*release);
   rotate(elbow,.1*pull,-.15*pull,-.08*pull+.05*release);
   rotate(grip,-.12*release,.22*pull,-.06*release);
   rotate(offArm,.11*release,.29*pull,-.18*pull);
   rotate(offHand,-.1*pull,-.16*release,.17*release);
   rotate(mantle,.21*pull,-.23*release,.14*release);
 }
};
function animate(role,b,time,{n=0,phase:t=Infinity,action,travel=1,hurt,down,revived}){
 const [root,hips,chest,head,arm,elbow,grip,offArm,offHand,leg,knee,rear,rearKnee,mantle]=b;
 const gettingUp=revived||action==='rally'||action==='revenge';
 const collapse=down?(hurt?ramp(1.12,1.55,t):1):0;
 const fall=Math.max(collapse,gettingUp?ramp(action==='revenge'?.33:.68,0,t):0);
 const cycle=time*(role==='seeker'?2.9:2.2)+n*2.4;
 const breath=Math.sin(cycle)*(1-.8*fall);
 rotate(chest,.029*breath,.026*Math.cos(cycle),0);
 rotate(head,-.023*breath,.044*Math.sin(.49*cycle),.018*breath);
 rotate(arm,0,.023*breath,-.035*breath);
 rotate(offArm,0,-.031*breath,.037*breath);
 rotate(mantle,.052*Math.sin(cycle+.4),.084*Math.sin(cycle-.7),.048*breath);

 if(travel>0&&travel<1){
   const step=Math.sin(travel*4*Math.PI),stride=step*Math.sin(travel*Math.PI);
   const lead=Math.max(0,stride),follow=Math.max(0,-stride);
   rotate(leg,-.37*stride,0,.21*stride);
   rotate(knee,.46*lead,0,.18*lead);
   rotate(rear,.37*stride,0,-.21*stride);
   rotate(rearKnee,.46*follow,0,.18*follow);
   rotate(chest,0,.21*stride,.05*stride);
   rotate(arm,.26*stride,0,-.16*stride);
   rotate(offArm,-.25*stride,0,.18*stride);
 }
 if(t<1.6){
   const prep=pulse(t,.03,.28,.34,.54),use=pulse(t,.31,.55,.65,1);
   const block=pulse(t,.14,.49,1.23,1.57);
   const swing=action==='strike'||action==='revenge'||action==='skill';
   if(swing)attacks[role](b,t,action==='skill');
   if(action==='guard'||action==='rally'||(action==='skill'&&role==='warden')){
     rotate(chest,.15*block,-.18*block,.09*block);
     rotate(head,.08*block,.12*block,-.04*block);
     rotate(offArm,-.22*block,-.26*block,.13*block);
     rotate(arm,-.11*block,.22*block,-.16*block);
   }
   if(action==='dodge'){
     const evade=pulse(t,.8,1.09,1.16,1.48);
     rotate(hips,-.14*evade,.33*evade,-.12*evade);
     rotate(chest,.18*evade,.25*evade,-.32*evade);
     rotate(head,-.18*evade,0,.13*evade);
     rotate(leg,.36*evade,.12*evade,-.11*evade);
     rotate(knee,-.28*evade,0,.13*evade);
     rotate(mantle,0,-.26*evade,.24*evade);
   }
   if(action==='search'||action==='forge'||action==='give'){
     const reach=action==='search'?pulse(t,.07,.4,.56,.96):use;
     rotate(chest,.3*reach,-.14*prep,.21*reach);
     rotate(head,.25*reach,-.13*reach,0);
     rotate(arm,-.19*reach,.16*reach,-.28*prep+.15*reach);
     rotate(elbow,.18*reach,.21*reach,-.34*prep);
     if(action==='forge')rotate(grip,-.27*prep,0,-.32*prep+.15*use);
     rotate(offArm,-.28*reach,.25*reach,-.24*reach);
   }
   if(action==='heal'||action==='revive'||action==='cast'||action==='break'||action==='flare'){
     const support=action==='heal'||action==='revive';
     const lift=support?pulse(t,.09,.51,.83,1.12):pulse(t,.08,.45,.62,.98);
     if(support){
       rotate(head,-.15*lift,0,0);
       rotate(offArm,.06*lift,0,.13*lift);
     }
     if(action==='break')rotate(chest,.13*use,-.38*use,.14*use);
     rotate(chest,-.15*prep,.22*use,.12*use);
     rotate(head,-.18*lift,0,-.08*use);
     rotate(arm,.13*use,-.27*lift,-.25*lift);
     rotate(elbow,-.18*lift,.22*use,-.15*lift);
     rotate(offArm,-.24*lift,.22*use,.29*lift);
     rotate(offHand,-.19*lift,.07*lift,.14*use);
     rotate(mantle,0,-.19*lift,.16*lift);
   }
   if(hurt){
     const recoil=pulse(t,1.1,1.2,1.23,1.57)*Math.min(1,.46+hurt*.13);
     rotate(chest,-.21*recoil,.24*recoil,-.23*recoil);
     rotate(head,-.16*recoil,.14*recoil,-.12*recoil);
     rotate(arm,.31*recoil,.1*recoil,.11*recoil);
     rotate(offArm,-.25*recoil,.19*recoil,.14*recoil);
   }
 }
 if(role==='ranger'||role==='mender'){
   // The bow tip and staff cross the front greave. Preserve the narrow
   // joint at that contact by shifting most of the gesture to the torso.
   arm.rotation.z*=.54;elbow.rotation.z*=.54;grip.rotation.z*=.54;
   arm.rotation.y*=.66;elbow.rotation.y*=.66;grip.rotation.y*=.66;
 }
 if(fall){
   rotate(root,-.23*fall,0,-.14*fall);
   rotate(hips,.14*fall,0,.16*fall);
   rotate(chest,.39*fall,-.27*fall,.69*fall);
   rotate(head,.31*fall,0,.18*fall);
   rotate(arm,-.41*fall,0,-.38*fall);
   rotate(offArm,-.14*fall,.16*fall,-.36*fall);
   rotate(leg,.36*fall,0,.15*fall);
   rotate(knee,-.57*fall,0,.34*fall);
   rotate(rear,.31*fall,0,-.24*fall);
   rotate(rearKnee,-.4*fall,0,.23*fall);
 }
}

export function heroRig(role){
 const bones=joints.map(([name,parent],i)=>{
   const [x,y]=i?landmarks[role][i-1]:[180,360];
   return {name,parent,x:(x-180)/360,y:1-y/360};
 });
 return {
   bones,weights:binding(role),
   prepare:(geometry,path)=>separateBlades(role,geometry,path),
   pose:(bones,time,ctx)=>animate(role,bones,time,ctx)
 };
}
