import {installSprites,fighterSprites,buildFor} from './boss-fighter-art.js';
import {drawEquipment,floorAngle} from './boss-equipment.js';

// The simulation owns every contact. This rig samples the match clock, so
// a seek, a restored room and two broadcasts all hit the same animation keys.
const tau=Math.PI*2;

const unit=x=>Math.max(0,Math.min(1,x));
const mix=(a,b,u)=>a+(b-a)*u;
const ease=x=>x*x*(3-2*x);
const rad=Math.PI/180;
const offset=(p,x,y,r)=>({x:p.x+x*Math.cos(r)-y*Math.sin(r),y:p.y+y*Math.cos(r)+x*Math.sin(r)});
const bone=(p,length,a)=>offset(p,length,0,a*rad);

// Upper arm angle, elbow flexion. Each pair is a shoulder-relative chamber
// and strike. Keep the wrist on the forearm's axis throughout the swing.
const keys={
  jab:[[85,121],[13,29]],cross:[[119,127],[12,25]],
  heavy:[[104,99],[-12,56]],rush:[[91,129],[8,27]],
  launcher:[[109,110],[-14,49]],grab:[[77,117],[20,40]],
  flurry:[[114,116],[16,26]],super:[[93,112],[12,24]]
};
// The contact windows and damage stay in the room. Left and right arm
// keys below are local to the fighter, mirrored together when they pivot.
const forms={
  jinra:{id:'palm',tilt:.04,dip:.22,back:[[88,135],[179,29]],lead:[[78,126],[9,25]]},
  vey:{id:'ghost',tilt:.52,dip:.45,back:[[95,131],[169,42]],lead:[[105,123],[-10,23]]},
  brann:{id:'quake',tilt:.70,dip:.91,back:[[35,128],[89,27]],lead:[[-8,53],[77,27]]},
  sova:{id:'veil',tilt:-.04,dip:.18,back:[[122,140],[56,139]],lead:[[41,128],[31,116]]},
  raze:{id:'wheel',tilt:-.35,dip:0,back:[[95,129],[159,58]],lead:[[100,120],[49,89]]},
  varro:{id:'pact',tilt:.15,dip:.32,back:[[135,134],[22,38]],lead:[[42,111],[-6,78]]},
  silt:{id:'lash',tilt:.36,dip:.77,back:[[51,126],[154,70]],lead:[[93,116],[32,34]]},
  morrow:{id:'hunt',tilt:.49,dip:.14,back:[[75,132],[130,125]],lead:[[112,111],[11,21]]},
  orrin:{id:'execute',tilt:.41,dip:.44}
};
// Neutral spacing belongs to the individual, not to an attack key. Feet
// are measured from the root, height is the pelvis above the sole.
const stances={
  //            spread  height  lead hip   spine   guard arm [upper, flex]
  jinra: {spread:107,height:317,shift:10,  lean:.108,lead:[66,127],back:[82,136]},
  vey:   {spread:121,height:301,shift:12,  lean:.172,lead:[57,111],back:[133,86]},
  brann: {spread:138,height:297,shift:5, lean:.159,lead:[70,111],back:[91,129]},
  sova:  {spread:93, height:320,shift:2, lean:.045,lead:[95,90], back:[94,127]},
  raze:  {spread:124,height:309,shift:8,  lean:.125,lead:[61,103],back:[108,97]},
  varro: {spread:116,height:308,shift:5, lean:.078,lead:[78,126],back:[90,122]},
  silt:  {spread:152,height:274,shift:3,lean:.308,lead:[72,103],back:[113,102]},
  morrow:{spread:136,height:266,shift:16, lean:.407,lead:[43,81], back:[124,64]},
  orrin: {spread:119,height:310,shift:6, lean:.055,lead:[92,111],back:[99,112]}
};

// Alternates keep their own body mechanics. 'id' stays distinct from the
// signature even when both moves hit the same heights.
const alternates={
  jinra:{id:'stomp',tilt:.24,dip:.79,back:[[117,119],[126,74]],lead:[[35,92],[54,67]]},
  vey:{id:'reverse',tilt:.32,dip:.42,back:[[127,92],[171,27]],lead:[[99,123],[-3,31]]},
  brann:{id:'haul',tilt:-.13,dip:.36,back:[[91,133],[162,26]],lead:[[77,128],[26,36]]},
  sova:{id:'spear',tilt:.36,dip:.38},
  raze:{id:'slag',tilt:.67,dip:.96,back:[[42,128],[82,24]],lead:[[14,58],[76,26]]},
  varro:{id:'orbit',tilt:.12,dip:.4},
  silt:{id:'snare',tilt:-.56,dip:.14},
  morrow:{id:'howl',tilt:-.69,dip:.11,back:[[103,130],[149,27]],lead:[[65,127],[53,38]]},
  orrin:{id:'split',tilt:.58,dip:.94}
};
const ram={id:'ram',tilt:.24,dip:.38,back:[[116,134],[108,132]],lead:[[66,127],[77,131]]};
const heelForm={id:'heel',tilt:-.46,dip:.27,back:[[82,124],[165,48]],lead:[[72,133],[138,133]]};
function arm(shoulder,rest,chamber,attack,wind,drive){
  const [angle,flex]=rest.map((v,i)=>mix(mix(v,chamber[i],wind),attack[i],drive));
  const elbow=bone(shoulder,104,angle);
  const hand=bone(elbow,112,angle-flex);
  return {shoulder,elbow,hand,flex,angle:(angle-flex)*rad};
}
function leg(hip,x,y,angle){
  const dx=x-hip.x,dy=y-hip.y;
  const length=Math.min(288,Math.max(1,Math.hypot(dx,dy)));
  const axis=Math.atan2(dy,dx);
  const knee=offset(hip,145,0,axis-Math.acos(length/290));
  return {hip,knee,foot:offset(hip,length,0,axis),angle};
}

// The grip drives both elbows. Solve in the shoulder plane so a claymore
// never floats between two independently keyed hands during a cut.
function reach(shoulder,hand){
  const dx=hand.x-shoulder.x,dy=hand.y-shoulder.y;
  const length=Math.max(65,Math.min(212,Math.hypot(dx,dy)));
  const theta=Math.atan2(dy,dx);
  const bend=Math.acos((104*104+length*length-112*112)/(208*length));
  const flex=Math.acos((length*length-104*104-112*112)/(2*104*112));
  const elbow=offset(shoulder,104,0,theta+bend);
  const angle=theta+bend-flex;
  return {shoulder,elbow,angle,hand:offset(elbow,112,0,angle),flex:flex/rad};
}
function fitHandle(near,far,hand,rotation){
  // Move the entire hilt, not individual palms, at the reach limits. The
  // forward hand must clear the lead shoulder when raising a two-hand axe.
  const bladeGrip=offset(far,-55,0,rotation);
  for(let i=0;i<4;i++)for(const pivot of [near,bladeGrip]){
    const dx=hand.x-pivot.x,dy=hand.y-pivot.y;
    const distance=Math.hypot(dx,dy);
    if(distance<66)hand.x=pivot.x+Math.sqrt(66*66-dy*dy);
    if(distance>211){
      hand.x=pivot.x+dx*211/distance;
      hand.y=pivot.y+dy*211/distance;
    }
  }
}
// Palm positions are relative to the breastbone. Carry each blade at a
// different balance point. The polearm stays lower than the light sabre.
const readyGrip={
  brann:[100,98,-1.26],sova:[124,72,-.45],silt:[77,112,-.17],
  orrin:[93,86,-.59],varro:[87,100,-.35]
};
function grip(p){
  const {champion:id,signature,name,wind,strike,block,sway,hip,tilt}=p;
  if(!Object.hasOwn(readyGrip,id))return;
  const two=id==='varro'||id==='orrin';
  const guard=block||signature==='veil';
  const overhead=['execute','quake','split'].includes(signature)||name==='heavy';
  const low=signature==='lash'||name==='sweep',high=name==='launcher';
  const defensive=['kick','air','dash','wheel','breaker'].includes(name);
  const orbital=signature==='orbit';
  const orbitArc=orbital?Math.sin(Math.PI*p.turn)**2:0;
  const start=block?[id==='sova'?152:126,58,-1.43]:readyGrip[id];
  const chamber=overhead?[123,-80,-1.73]:high?[76,125,.48]:
    defensive?[113,52,-1.28]:[77,87,-1.19];
  const attack=overhead?[109,126,.75]:low?[124,109,.28]:high?[124,-71,-1.28]:
    guard?[131,28,-1.53]:signature==='pact'?[136,16,-.49]:
    signature==='haul'?[146,45,-.54]:signature==='spear'?[222,-3,-.11]:
    signature==='snare'?[137,-65,-1.24]:orbital?[146,4,-.06]:
    defensive?[132,91,-1.11]:[145,14,-.23];
  const cut=p.follow*strike;
  const finish=overhead?[2,55,.47]:high?[-22,-33,-.37]:
    low?[6,31,.32]:guard?[0,-6,-.07]:defensive?[10,7,-.08]:
    signature==='spear'?[-38,15,.14]:signature==='haul'?[-76,78,.82]:
    orbital?[-14,35,-.08]:[4,57,.59];
  const rest=[start[0]+sway*4,start[1]+sway*3,start[2]+sway*.042];
  const [x,y,angle]=rest.map((v,i)=>mix(mix(v,chamber[i],wind),attack[i],strike)+finish[i]*cut);
  const root=offset(hip,0,-175+3*p.dip,tilt);
  const roll=35*Math.sin(Math.PI*orbitArc);
  const hand={x:root.x+x-120*orbitArc,y:root.y+y+121*orbitArc+roll};
  // Rotate the shoulder girdle toward the target, so a thrust gains
  // reach without ever lengthening the upper arm or forearm.
  const spread=(two?44:51)+18*(buildFor(id).build-1);
  const rotation=spread*strike*(orbital?1.14-orbitArc:signature==='spear'?1.52:.49);
  const near=offset(root,rotation-spread,5-9*wind,tilt*.48);
  const far=offset(root,spread-rotation,-4+5*sway,tilt*.48);
  p.weaponAngle=floorAngle(id,hand.y,angle-2.85*orbitArc);
  if(two)fitHandle(near,far,hand,p.weaponAngle);
  p.arms[0]=reach(near,hand);
  if(two){
    p.arms[1]=reach(far,offset(hand,55,0,p.weaponAngle));
  }else{
    const fist=p.arms[1];
    // Keep the far elbow in silhouette. Only true grapples and
    // unarmed counters take it out of its supporting position.
    const support=id==='brann'?[177,21]:id==='silt'?[204,21]:[122,-23];
    const free=signature==='haul'||signature==='quake'||name==='jab'||name==='grab';
    const u=free?Math.max(wind,strike):0;
    const target={x:mix(root.x+support[0]-38*strike,fist.hand.x,u),
      y:mix(root.y+support[1]+4*sway-26*strike,fist.hand.y,u)};
    if(id==='sova'&&name==='breaker')target.x+=66*strike;
    // Throw the free arm back for balance on a long thrust.
    if(signature==='spear'){
      target.x-=152*strike;
      target.y+=137*strike+64*Math.sin(Math.PI*strike);
    }
    if(signature==='haul'){
      const base=p.arms[0];
      const rest=[Math.atan2(base.elbow.y-near.y,base.elbow.x-near.x)/rad,base.flex];
      p.arms[0]=arm(near,rest,[116,114],[144-24*p.follow,25+54*p.follow],wind,strike);
      p.weaponAngle=mix(p.weaponAngle,-2.68+.54*p.follow,strike);
    }
    p.arms[1]=reach(far,target);
  }
}

// Over the load-bearing half of the stride the ankle travels exactly
// opposite the root. The return half carries it forward with a toe lift.
function tread(phase,amount){
  const q=phase-Math.floor(phase),u=unit((q-.5)*2);
  return {x:(.25-q+ease(u))*156*amount,lift:Math.sin(Math.PI*u)**2*amount};
}
function supportY(x,ankleX,ankleY){
  // Keep a small bend in each knee even at full extension.
  return ankleY-14-Math.sqrt(Math.max(0,286**2-(ankleX-x)**2));
}

export function boxerPose(b,t,tall,still=false){
  const a=b.fight,m=a.move;
  const champion=b.champion??a.champion??'jinra';
  const build=buildFor(champion);
  const name=m&&t>=m.started&&t<m.endsAt?m.name:'';
  const stance=stances[champion]??stances.jinra;
  const form=name==='signature'?forms[champion]??forms.jinra:
    name==='alternate'?alternates[champion]:name==='breaker'?ram:name==='wheel'?heelForm:null;
  const signature=form?.id;
  const active=name?unit((t-m.hitAt)/Math.max(1,m.activeUntil-m.hitAt)):0;
  const startup=name?(t>=m.hitAt?1:unit((t-m.started)/Math.max(1,m.hitAt-m.started))):0;
  const recovery=name?unit((t-m.activeUntil)/Math.max(1,m.endsAt-m.activeUntil)):1;
  // The room owns the hit window. Move through the contact instead of
  // freezing an outstretched arm until the last eligible frame.
  const follow=Math.sin(Math.PI*active);
  const slam=signature==='stomp',spinning=signature==='heel',ramming=name==='breaker';
  const flurry=name==='flurry',rising=name==='launcher',hammer=name==='heavy';
  const echo=slam?Math.sin(Math.PI*unit((active-.13)/.52)):0;
  const orbit=signature==='orbit'||spinning;
  const turn=orbit?ease(unit(active/.83)):0;
  const long=name==='super'||!!form;
  const returnAt=flurry?.84:long?.68:hammer||rising?.43:.27;
  const returnAmount=long?.21:flurry?.25:hammer||rising?.33:.53;
  const settle=(1-returnAmount*ease(unit((active-returnAt)/(1-returnAt))))*(1-ease(recovery));
  const body=ease(unit((startup-.12)/.88))*settle;
  const strike=ease(unit((startup-.32)/.68))*settle;
  const wind=Math.sin(startup*Math.PI)*(1-.24*startup);
  const curl=flurry?Math.cos(tau*active*2):0;
  // Project only one room update ahead. Hold at the arena limits and stop
  // travelling on the verdict, but let a jump land before the victory pose.
  const dt=!still&&Number.isFinite(t-b.t)?Math.max(0,t-b.t):0;
  const lead=Math.min(dt,45);
  const vx=Number.isFinite(a.vx)&&!b.ending?a.vx:0;
  const root=(Number.isFinite(a.x)?a.x:0)+vx*lead/1000;
  const airborne=Number.isFinite(a.jumpAt)&&Number.isFinite(a.jumpMs)&&a.jumpMs>0;
  const arc=airborne&&dt>0?unit((b.t+(b.ending?dt:lead)-a.jumpAt)/a.jumpMs):null;
  const jump=arc===null?unit(Number.isFinite(a.y)?a.y:0):4*arc*(1-arc),face=a.facing<0?-1:1;
  const last=a.last,elapsed=last?t-last.at:Infinity;
  const hurt=last?.result==='miss'&&elapsed>=0&&elapsed<290?Math.sin(Math.PI*Math.sqrt(elapsed/290)):0;
  const recoilHit=last&&last.result!=='miss'&&elapsed>=0&&elapsed<148?
    Math.sin(Math.PI*Math.sqrt(elapsed/148)):0;
  const lost=b.ending==='won',win=b.ending==='lost';
  const recoil=lost?1:hurt*face*(last?.side||1);
  const block=!b.ending&&!!a.guard&&!name,duck=+(!b.ending&&!!a.crouch);
  const dash=name==='dash'?strike:0,low=name==='sweep'?strike:0;
  const wheel=signature==='wheel'?strike:0;
  const hunt=signature==='hunt'?strike:0;
  const legAttack=spinning||slam||name==='kick'||name==='air'||name==='sweep';
  const kick=name==='kick'||name==='air'?strike:wheel;
  const rear=name==='cross'||rising;
  const punch=keys[name]?strike:0;
  const push=keys[name]||ramming?body:0;
  const ground=tall?1400:840,k=tall?1.12:.97;
  const x=(tall?540:960)+Math.max(-1,Math.min(1,root))*(tall?94:142);
  const y=ground-jump*(tall?158:162);
  const travel=(x-(tall?540:960))*face/k;
  const stride=still||jump||(name&&!ramming)?0:unit(Math.abs(vx)*2);
  const toe=tread(travel/156,stride),heel=tread(travel/156+.5,stride);
  const step=(toe.x-heel.x)/78;
  const beat=tau*travel/156;
  const rhythm=t/(459+build.i*18)+build.i*.69;
  const sway=still?0:Math.sin(rhythm)+.18*Math.sin(2.74*rhythm);
  const weave=still?0:Math.sin(rhythm*.72-.87);
  const beast=champion==='silt'||champion==='morrow';
  // Exhale into a crouch, raise a knee during the chamber, and take the
  // load back onto the planted leg on landing. The pelvis moves first.
  const compression=Math.sin(Math.PI*unit(jump*2.5));
  const dip=Math.max(duck*.93,low,wind*(rising?.67:hammer?.17:.31),dash*.48,
    lost?1:0,(form?.dip??0)*body,compression*.29,block?.17:0);
  const shift=push*((tall?19:31)+(rear?8:0))+hunt*19+dash*24+(form?.tilt??0)*body*35;
  const rotate=orbit?Math.sin(tau*turn):0;
  const second=slam?echo*strike:0;
  const heelDrive=spinning?strike:0;
  const balance=kick+heelDrive;
  const hip={x:stance.shift+shift-22*wind-54*balance-18*dip+9*weave-13*recoil-9*recoilHit+rotate*16,
    y:-stance.height+dip*(stance.height-153)+21*jump+4*sway+8*stride*Math.cos(beat*2)+hurt*25+recoilHit*7
      -16*push+(rising?-22:hammer?19:6)*follow-65*second};
  const ankle={
    x:stance.spread+toe.x+171*(kick+low)+18*dash-108*wheel*follow+47*hunt-42*wind*legAttack-50*second,
    y:-29-38*toe.lift-107*jump-363*kick-37*low-157*wind*legAttack-171*wheel*follow-98*hunt-141*second
  };
  const rearAnkle={x:-stance.spread+heel.x-27*dash+28*balance+29*dip,y:-29-34*heel.lift-80*jump};
  // Boot pivots lift the heel but leave the toe on the stage. Constrain
  // the pelvis before solving either knee to avoid a sliding support foot.
  const pivot=(.16*push+.12*dash+.09*low+.19*heelDrive)*(1-stride);
  rearAnkle.y-=62*Math.sin(pivot);
  hip.y=Math.max(hip.y,supportY(hip.x-40,rearAnkle.x,rearAnkle.y));
  if(!kick&&!low&&!legAttack&&!hunt)hip.y=Math.max(hip.y,supportY(hip.x+40,ankle.x,ankle.y));
  // Narrow-camera shoulder turn keeps the outstretched glove clear of HUD.
  const lean=ramming?.09:tall?.045+.032*follow:.25+.075*follow;
  const twist=flurry?strike*(1-curl)*.5:rear?push:orbit?Math.sin(turn*Math.PI)*strike:0;
  const tilt=stance.lean*(1-(ramming?.55:0)*body)+.133*dip-.24*wind+lean*push-.48*kick-.39*low+
    .42*dash-.355*recoil*(1-punch)+(form?.tilt??0)*body+.021*weave+.05*step+.047*rotate-.19*second+
    (hammer?.135:rising?-.17:flurry?-.065*curl:0)*follow-.056*recoilHit;
  const lift=signature==='howl'||signature==='snare'?strike:0;
  const head=offset(hip,beast?22+14*lift:15,(beast?-237:-242)+7*dip-9*lift-2*sway,tilt);
  const belt=offset(hip,15,-24,tilt);
  const leadHip={x:hip.x+40,y:hip.y+14};
  if(spinning){
    // An angular sweep keeps the ankle on an arc around the hip. A straight
    // hand-off between the two sides inverts the knee at the midpoint.
    const sweep=Math.sin(Math.PI*turn);
    const extension=offset(leadHip,282-141*sweep,0,.07+2.87*turn);
    ankle.x=mix(ankle.x,extension.x,heelDrive);
    ankle.y=mix(ankle.y,extension.y,heelDrive);
  }
  const frontLeg=leg(leadHip,ankle.x,ankle.y,
    -.23*toe.lift-.33*low-1.05*kick+.28*jump-.63*wheel-.42*wind*legAttack+heelDrive*(-.64+2.72*turn));
  const backLeg=leg({x:hip.x-40,y:hip.y+14},rearAnkle.x,rearAnkle.y,.33*heel.lift+.5*jump+pivot);
  const pair=keys[name];
  const arms=[-1,1].map(sign=>{
    const lead=sign===1;
    const striking=pair&&(lead!==rear||name==='grab'||name==='super'||flurry);
    const depth=lead?114*twist:96*twist;
    const quarter=tall?(form?strike*(signature==='hunt'?52:signature==='quake'?0:34):rear?0:36*push):0;
    const roll=sign*(step*7+3*sway-5+4*weave)+3*dip;
    const shoulder=offset(hip,sign*(52+38*(build.build-1)*(1-strike)-depth-quarter),-175+roll,tilt);
    const tucked=lead?twist:0;
    const [upper,flex]=lead?stance.lead:stance.back;
    const rest=block?(lead?[47,134]:[65,139]):win?(lead?[-12,63]:[121,137]):
      lost?[102,58]:lead?[upper+4*sway+kick*39+dash*36+41*tucked+12*step,
        flex-20*dash+8*tucked+3*weave]:[upper-3*sway+kick*16-10*step-16*jump,
        flex-22*kick-14*jump+2*weave];
    const [chamber,attack]=form?.lead?(lead?form.lead:form.back):striking?pair:[rest,rest];
    const swing=form?[attack[0]+follow*(lead?4:-4),attack[1]+follow*6]:
      striking?[attack[0]+(rising?-21:hammer?32:name==='grab'?29:9)*follow,
        attack[1]+follow*(name==='grab'?65:17)+recoilHit*9]:attack;
    const extension=flurry?.5+sign*.5*curl:1;
    return arm(shoulder,rest,chamber,swing,wind,strike*extension);
  });
  const pose={x,y,ground,k,face,hip,tilt,head,belt,arms,frontLeg,backLeg,name,signature,
    strike,active,wind,dash,rising,low,kick,rear,sway,block,hurt,lost,win,step,twist,follow,lift,turn,
    clock:t,start:m?.started,contact:m?.hitAt,champion,dip,jump,tall,duck,stride,
    w:tall?1080:1920,h:tall?1920:1080};
  grip(pose);
  // At the edge, tuck the elbow toward the ribs. Re-solve the chain to
  // the camera-safe point rather than scaling the fist or chopping it off.
  if(tall&&champion!=='varro'&&champion!=='orrin'){
    const inset=champion==='morrow'?110:champion==='sova'?98:86;
    const reachX=(pose.w/2-Math.abs(travel*k))/k-inset;
    for(const [i,a] of arms.entries()){
      if(a.hand.x>reachX)arms[i]=reach(a.shoulder,{x:reachX,y:a.hand.y});
    }
  }
  const targets={high:offset(head,17,-27,tilt*.25),mid:belt,low:offset(frontLeg.foot,2,-24,frontLeg.angle)};
  pose.targets={};
  for(const [key,p] of Object.entries(targets))pose.targets[key]={x:x+p.x*k*face,y:y+p.y*k};
  return pose;
}

// Rig registration points in local units. The head and chest pivot at the
// neck and pelvis, limbs are cut along their long axis from proximal to distal.
const shapes={
  helm:[-47,-61,92,125],body:[-91,-213,185,267],shoulder:[-56,-46,111,109],
  bicep:[-35,-26,74,160],bracer:[-36,-27,76,156],fist:[-36,-30,89,58],
  thigh:[-44,-28,90,197],greave:[-38,-32,78,199],boot:[-30,-36,109,65]
};
// Atlas gutters aren't uniform. Normalized art bounds avoid bleeding the
// boot into the shin, or the knee into the wrist at any packaged resolution.
const cells=[
  [52,4,355,404],[476,2,773,413],[876,28,1222,396],
  [108,417,325,815],[521,419,717,811],[839,478,1236,748],
  [84,821,326,1252],[509,817,716,1253],[818,943,1247,1177]
];
let sprites,loading,cloth;

// Bake the moon-facing and fire-facing edges into local texture space once.
// A soft 2px alpha fringe survives, isolated matte speckles do not.
function illuminate(c,w,h){
  const image=c.getImageData(0,0,w,h),rgba=image.data;
  const alpha=new Uint8Array(w*h);
  for(let i=0;i<alpha.length;i++){
    const a=rgba[4*i+3];
    alpha[i]=a>168?255:a<78?0:(a-78)*2.8;
    rgba[4*i+3]=alpha[i];
  }
  for(let i=0;i<alpha.length;i++){
    if(!alpha[i])continue;
    const x=i%w,y=Math.floor(i/w);
    let cool=0,fire=0;
    for(const j of [2,5,11]){
      const weight=j===2?.55:j===5?.31:.14;
      if(y<j||x<j||!alpha[i-w*j-j])cool+=weight*.72;
      if(y+j>=h||x+j>=w||!alpha[i+w*j+j])fire+=weight*.73;
    }
    const k=i*4;
    rgba[k]=rgba[k]*1.05+cool*102+fire*233;
    rgba[k+1]=rgba[k+1]*1.04+cool*181+fire*116;
    rgba[k+2]=rgba[k+2]*1.09+cool*226+fire*28;
  }
  c.putImageData(image,0,0);
}
function gather(sheet){
  const map={};
  const width=sheet.naturalWidth,height=sheet.naturalHeight;
  for(const [index,key] of Object.keys(shapes).entries()){
    const [left,top,right,bottom]=cells[index].map((v,i)=>Math.round(v*(i%2?height:width)/1254));
    const sprite=document.createElement('canvas');
    sprite.width=right-left;sprite.height=bottom-top;
    const ctx=sprite.getContext('2d');
    ctx.drawImage(sheet,-left,-top);
    illuminate(ctx,sprite.width,sprite.height);
    map[key]=sprite;
  }
  return map;
}
function weave(){
  const tile=document.createElement('canvas');
  tile.width=tile.height=96;
  const c=tile.getContext('2d');
  const image=c.createImageData(96,96);
  let state=937;
  for(let i=0;i<96*96;i++){
    state=(state*16807)%2147483647;
    const v=state/2147483647;
    const row=Math.floor(i/96),stripe=(row+i)%4===0;
    const j=4*i;
    image.data[j]=v>.74?238:12;
    image.data[j+1]=v>.74?152:2;
    image.data[j+2]=v>.74?99:5;
    image.data[j+3]=v>.74?38*v:stripe?62:v*70;
  }
  c.putImageData(image,0,0);
  return c.createPattern(tile,'repeat');
}
export function prepareBoxer(){
  if(!loading)loading=Promise.all([import('./boss-warrior.js'),import('./boss-fighter.js'),
    import('./boss-faces.js'),import('./boss-limbs.js')])
    .then(async([{warriorSheet},{fighterSheet},{faceSheet},{limbSheet}])=>{
    const images=[warriorSheet,fighterSheet,faceSheet,limbSheet].map(src=>{
      const img=new Image();img.src=src;return img;
    });
    await Promise.all(images.map(img=>img.decode()));
    sprites=gather(images[0]);
    installSprites(images[1],images[2],images[3]);
    cloth=weave();
    return true;
  });
  return loading;
}

function stamp(c,key,anchor,angle=0){
  c.save();
  c.translate(anchor.x,anchor.y);
  c.rotate(angle);
  c.drawImage(sprites[key],...shapes[key]);
  c.restore();
}
const downAxis=(a,b)=>Math.atan2(a.x-b.x,b.y-a.y);

function stride(c,leg){
  const {hip,knee,foot,angle}=leg;
  stamp(c,'thigh',hip,downAxis(hip,knee));
  stamp(c,'boot',foot,angle);
  stamp(c,'greave',knee,downAxis(knee,foot));
}
function armPlate(c,arm){
  const {shoulder,elbow,hand,angle}=arm;
  const r=downAxis(shoulder,elbow);
  stamp(c,'bicep',shoulder,r);
  stamp(c,'shoulder',shoulder,r*.52);
  stamp(c,'bracer',elbow,downAxis(elbow,hand));
  stamp(c,'fist',hand,angle);
}

// A travelling wave along the cloth keeps its tied end pinned to the
// collar. The split hem lifts with a leap and snaps back after a rush.
function mantle(c,p,time){
  const neck=offset(p.hip,-38,-192,p.tilt);
  const wind=Math.min(1,p.dash+.75*p.strike+(p.ground-p.y)/173);
  const length=285,count=7;
  const wave=time/245;
  function point(u,fold){
    const lift=wind*136+56;
    const sway=Math.sin(wave-5*u+fold*.3);
    return [-u*(95+lift+sway*16)-(1+u*1.8)*fold-Math.sin(u*4.4)*48,
      u*(length-1.2*lift+15*sway)+fold*.48];
  }
  c.save();c.translate(neck.x,neck.y);
  for(let i=0;i<count;i++){
    const edge=(count/2-i)*12;
    const bend=Math.sin(i*7.73);
    const end=.71+.26*Math.abs(bend);
    const hue=i%4;
    c.beginPath();
    for(let j=0;j<=14;j++)c.lineTo(...point(end*j/14,edge+9));
    c.lineTo(...point(end-.09,edge+4));
    for(let j=14;j>=0;j--)c.lineTo(...point(end*j/14,edge-1));
    c.closePath();
    const grad=c.createLinearGradient(0,-20,-181,200);
    grad.addColorStop(0,'#210e16');
    grad.addColorStop(.36,['#721812','#4e101a','#952b20','#8b241f'][hue]);
    grad.addColorStop(.76,['#310f19','#490f1a','#641019','#44121b'][hue]);
    grad.addColorStop(1,i===0?'#7d271c':'#250d14');
    c.fillStyle=grad;c.fill();
    c.fillStyle=cloth;c.fill();
    if(hue===0){
      c.beginPath();
      for(let j=1;j<=9;j++)c.lineTo(...point(end*j/9,edge+8));
      c.lineWidth=1.25;c.strokeStyle='#eb643968';c.stroke();
    }
  }
  c.restore();
}

function gorget(c,p){
  c.save();c.translate(p.hip.x,p.hip.y);c.rotate(p.tilt);
  const fold=c.createLinearGradient(-44,0,46,0);
  fold.addColorStop(0,'#9c3829');fold.addColorStop(.37,'#51191c');
  fold.addColorStop(.75,'#180e12');fold.addColorStop(1,'#8f3728');
  const scarf=new Path2D('M-44 -205L-27 -237L33 -231L51 -190L-22 -171Z');
  c.fillStyle=fold;c.fill(scarf);
  c.fillStyle=cloth;c.fill(scarf);
  c.lineWidth=2;
  for(let i=0;i<5;i++){
    c.beginPath();c.moveTo(-39,-206+i*4);
    c.quadraticCurveTo(-5,-182+i*4,39,-205+i*3);
    c.strokeStyle=i%2?'#b05b3766':'#150f13ba';c.stroke();
  }
  c.restore();
}

// The miniature raiders retain their original plate atlas, baked into small pose
// frames once rather than resampling all 19 moving parts for every seat.
export function drawRaider(c,p,time){
  if(!sprites)return false;
  c.save();
  c.imageSmoothingEnabled=true;
  c.imageSmoothingQuality='high';
  mantle(c,p,time);
  stride(c,p.backLeg);
  stride(c,p.frontLeg);
  if(!p.rear)armPlate(c,p.arms[1]);
  gorget(c,p);
  stamp(c,'body',p.hip,p.tilt);
  if(p.rear)armPlate(c,p.arms[1]);
  const look=p.tilt*.34-p.hurt*.24+(p.lost?.46:0);
  stamp(c,'helm',p.head,look);
  armPlate(c,p.arms[0]);
  c.restore();
  return true;
}
const limbBounds={
  body:[-81,-225,153,204],shoulder:[-32,-26,65,69],hips:[-82,-66,167,123],
  bicep:[-34,-32,66,160],bracer:[-28,-18,56,145],fist:[-26,-23,65,48],
  thigh:[-46,-37,93,217],greave:[-30,-26,62,199],boot:[-24,-32,96,61]
};
const headBounds=[
  [-57,-48,106,106],[-62,-51,112,112],[-62,-60,140,132],
  [-58,-58,109,116],[-66,-64,139,130],[-68,-64,139,137],
  [-46,-53,161,133],[-66,-59,145,135],[-43,-51,94,108]
];
// Bake material transitions once per source part. The edge of a cut
// muscle fades into the overlapped joint instead of exposing a flat cap.
// The far side is in the torso's shadow, including during a step.
const surfaces=new WeakMap();
function surface(kit,key,far){
  const source=kit[key];
  let variants=surfaces.get(source);
  if(!variants){variants=[];surfaces.set(source,variants);}
  const slot=far?1:0;
  if(variants[slot])return variants[slot];
  const image=document.createElement('canvas');
  const w=image.width=source.width,h=image.height=source.height;
  const c=image.getContext('2d');
  c.drawImage(source,0,0);
  const edges={
    shoulder:[0,.38],bicep:[0,.22],bracer:[.16,.12],fist:[.19,0],
    hips:[.035,.28],thigh:[0,.15],greave:[.12,.12],boot:[.12,0]
  }[key];
  if(edges){
    const [start,end]=edges;
    const gradient=key==='fist'?c.createLinearGradient(0,0,w,0):c.createLinearGradient(0,0,0,h);
    gradient.addColorStop(0,start?'transparent':'black');
    gradient.addColorStop(start,'black');
    gradient.addColorStop(1-end,'black');
    gradient.addColorStop(1,end?'transparent':'black');
    c.globalCompositeOperation='destination-in';
    c.fillStyle=gradient;c.fillRect(0,0,w,h);
  }
  c.globalCompositeOperation='source-atop';
  const shade=c.createLinearGradient(.18*w,.12*h,w,.92*h);
  shade.addColorStop(0,far?'#17162143':'#20161909');
  shade.addColorStop(.57,far?'#17101956':'#22131718');
  shade.addColorStop(1,far?'#16091275':'#150e183a');
  c.fillStyle=shade;c.fillRect(0,0,w,h);
  variants[slot]=image;
  return image;
}

function wear(c,kit,key,anchor,angle,far=false){
  c.save();
  c.translate(anchor.x,anchor.y);
  c.rotate(angle);
  if(key==='head'){
    c.drawImage(kit.head,...headBounds[kit.style.i]);
  }else{
    const width=kit.style.build;
    if(key==='fist')c.scale(kit.style.hand,kit.style.hand);
    else if(key==='boot')c.scale((width+1)/2,1);
    else c.scale(width,1);
    c.drawImage(surface(kit,key,far),...limbBounds[key]);
  }
  c.restore();
}
function limb(c,kit,arm,far=false){
  const {shoulder,elbow,hand,angle}=arm;
  const r=downAxis(shoulder,elbow);
  wear(c,kit,'bicep',shoulder,r,far);
  wear(c,kit,'shoulder',shoulder,r*.36,far);
  wear(c,kit,'bracer',elbow,downAxis(elbow,hand),far);
  if(kit.id==='orrin'||kit.id==='sova'){
    c.save();c.translate(shoulder.x,shoulder.y);c.rotate(r*.44);c.scale(.85,.81);
    c.drawImage(sprites.shoulder,...shapes.shoulder);c.restore();
  }
}

function paw(c,kit,point,r){
  c.save();c.translate(point.x,point.y);c.rotate(r);
  const dark=kit.id==='raze',wolf=kit.id==='morrow';
  const nail=new Path2D('M-2 -6Q15 -5 20 9Q8 5 -4 6Z');
  for(let i=0;i<4;i++){
    c.save();c.translate(65-i*10,6+3*i);
    const pad=c.createRadialGradient(-7,-8,2,0,0,23);
    pad.addColorStop(0,wolf?'#9d9ba0':dark?'#734433':'#95844f');
    pad.addColorStop(.63,wolf?'#3b4049':dark?'#35202a':'#4b4226');
    pad.addColorStop(1,'#211618');
    c.beginPath();c.ellipse(-6,0,18,13,.22,0,tau);c.fillStyle=pad;c.fill();
    c.fillStyle=cloth;c.fill();
    c.beginPath();c.translate(6,3);c.fillStyle=dark?'#fb8b33':'#b5a684';
    c.fill(nail);c.strokeStyle='#211b19';c.lineWidth=1;c.stroke(nail);
    c.restore();
  }
  c.restore();
}
function foot(c,kit,leg,far=false){
  const {hip,knee,foot,angle}=leg;
  wear(c,kit,'thigh',hip,downAxis(hip,knee),far);
  wear(c,kit,'greave',knee,downAxis(knee,foot),far);
  wear(c,kit,'boot',foot,angle,far);
  if(['morrow','silt','raze'].includes(kit.id))paw(c,kit,foot,angle);
}
function ties(c,kit,p,time){
  // Two different cloth lengths trail the knot. Neither the knot nor the
  // loose tips depend on frame history, even when drawing a still or replay.
  const u=p.strike*.7+.4*(p.ground-p.y)/170+.4*Math.abs(p.step);
  const anchor=offset(p.hip,-44*kit.style.build,-27,p.tilt*.34);
  for(let i=0;i<2;i++){
    const amp=120+u*104+41*i;
    const drop=102+43*i-u*102;
    const wave=Math.sin(time/223+i)*17;
    c.save();
    c.translate(anchor.x,anchor.y);
    c.beginPath();c.moveTo(12,0);
    c.bezierCurveTo(-81,7,-amp*.45,drop*.6+wave,-amp,drop);
    c.lineTo(-amp+27,drop+2);
    c.lineTo(-amp+8,drop+19);
    c.bezierCurveTo(-amp*.42,drop*.69+wave,-47,28,15,24);
    const silk=c.createLinearGradient(-amp,0,0,0);
    silk.addColorStop(0,'#130c13');silk.addColorStop(.23,kit.color);
    silk.addColorStop(.43,'#180e11');silk.addColorStop(.71,kit.color);silk.addColorStop(1,'#27161a');
    c.fillStyle=silk;c.fill();
    c.fillStyle=cloth;c.fill();
    c.strokeStyle='#f69a4333';c.lineWidth=1;c.stroke();
    c.restore();
  }
}
function chestGear(c,kit,p){
  const i=kit.style.i;
  c.save();
  c.translate(p.hip.x,p.hip.y);c.rotate(p.tilt);c.scale(kit.style.build,1);
  if(i===2){
    for(let j=0;j<=21;j++){
      const u=j/21;
      const x=-40+94*u,y=-195+43*Math.sin(Math.PI*u);
      c.beginPath();c.ellipse(x,y,6,j%2?1.7:4,Math.cos(Math.PI*u),0,tau);
      c.lineWidth=4;c.strokeStyle='#352318';c.stroke();
      c.lineWidth=2;c.strokeStyle=j%2?'#8f7850':'#efce8e';c.stroke();
    }
  }
  c.restore();
}

function silhouette(c,kit,p,time){
  const sheet=kit.extension;
  if(!sheet)return;
  const travel=p.strike*(.76+.35*p.follow)+.36*Math.abs(p.step);
  if(kit.id==='silt'){
    const base=offset(p.hip,-54,16,p.tilt*.24);
    c.save();c.translate(base.x,base.y);
    c.rotate(-.28+Math.sin(time/331)*.073+.26*travel);
    c.drawImage(sheet,-354,-55,383,119);
    c.restore();
    return;
  }
  const root=offset(p.hip,-41,-158,p.tilt);
  for(const far of [true,false]){
    const wingbeat=.09*Math.sin(time/430+.24*Number(far));
    const opening=p.jump*.31+travel*.22;
    const edge=(p.face>0?p.x:p.w-p.x)/p.k+root.x;
    const span=Math.min(edge,kit.id==='raze'?427:391)*(far?.82:1);
    c.save();
    c.translate(root.x+Number(far)*21,root.y);
    c.rotate((far?.14:-.47)+wingbeat+opening);
    c.drawImage(sheet,-span+23,-46,span,span*.36);
    c.restore();
  }
}

function drawChampion(c,p,time,kit){
  c.imageSmoothingEnabled=true;
  c.imageSmoothingQuality='high';
  silhouette(c,kit,p,time);
  if(!kit.extension)ties(c,kit,p,time);
  drawEquipment(c,p,kit,'back');
  foot(c,kit,p.backLeg,true);
  foot(c,kit,p.frontLeg);
  if(!p.rear)limb(c,kit,p.arms[1],true);
  wear(c,kit,'body',p.hip,p.tilt);
  chestGear(c,kit,p);
  wear(c,kit,'hips',p.hip,p.tilt*.49+.064*p.step-.12*p.twist);
  if(p.rear)limb(c,kit,p.arms[1]);
  wear(c,kit,'head',p.head,p.tilt*.22-.58*p.lift-p.hurt*.31+.032*p.step-.085*p.wind+(p.lost?.46:0));
  limb(c,kit,p.arms[0]);
  drawEquipment(c,p,kit,'front');
  // Equipment draws hands closed around their individual sockets. Only
  // unarmed hands receive the longer punching silhouette.
  if(!['vey','varro','orrin'].includes(kit.id)){
    const free=p.arms[1];
    wear(c,kit,'fist',free.hand,free.angle,!p.rear);
  }
  if(p.weaponAngle==null&&kit.id!=='vey'){
    const near=p.arms[0];
    wear(c,kit,'fist',near.hand,near.angle);
  }
}

// A linked attack can replace the old action halfway through its arc.
// Keep the outgoing pose on each individual canvas for a short crossfade.
// Never carry it through a seek, a restored round, or into a contact frame.
const motionTracks=new WeakMap();
const mixPoint=(a,b,t)=>({x:mix(a.x,b.x,t),y:mix(a.y,b.y,t)});
function carryArm(a,b,u){
  const shoulder=mixPoint(a.shoulder,b.shoulder,u);
  const upper=arm=>Math.atan2(arm.elbow.y-arm.shoulder.y,arm.elbow.x-arm.shoulder.x);
  const angleA=upper(a),delta=upper(b)-angleA;
  const angle=angleA+Math.atan2(Math.sin(delta),Math.cos(delta))*u;
  const flex=mix(a.flex,b.flex,u),elbow=bone(shoulder,104,angle/rad);
  return {shoulder,elbow,hand:bone(elbow,112,angle/rad-flex),angle:angle-flex*rad,flex};
}
export function displayPose(track,p,still=false){
  const prev=track.last;
  const delta=p.clock-prev?.clock;
  if(still||!prev||delta<0||delta>96||p.champion!==prev.champion||p.tall!==prev.tall){
    track.from=null;
  }else if(prev.face!==p.face||prev.name!==p.name||prev.duck!==p.duck||
      prev.block!==p.block||prev.stride!==p.stride){
    track.from=prev;
    track.start=p.name?p.start:prev.clock;
    track.end=p.name?Math.min(p.contact,track.start+80):track.start+92;
  }
  if(!track.from||p.clock>=track.end||p.clock<track.start){
    track.from=null;
    track.last=p;
    return p;
  }
  const a=track.from;
  const u=ease((p.clock-track.start)/(track.end-track.start));
  const turning=a.face!==p.face;
  const hip=mixPoint({x:turning?-a.hip.x:a.hip.x,y:a.hip.y},p.hip,u);
  const tilt=mix(turning?-a.tilt:a.tilt,p.tilt,u);
  const beast=p.champion==='morrow'||p.champion==='silt';
  const lift=mix(a.lift,p.lift,u),dip=mix(a.dip,p.dip,u);
  const head=offset(hip,beast?22+14*lift:15,(beast?-237:-242)+7*dip-9*lift-2*p.sway,tilt);
  const blendLeg=(prev,next,sign)=>leg({x:hip.x+sign*40,y:hip.y+14},
    mix(prev.foot.x*(turning?-1:1),next.foot.x,u),mix(prev.foot.y,next.foot.y,u),
    mix(turning?-prev.angle:prev.angle,next.angle,u));
  const art={...p,hip,tilt,head,lift,dip,frontLeg:blendLeg(turning?a.backLeg:a.frontLeg,p.frontLeg,1),
    backLeg:blendLeg(turning?a.frontLeg:a.backLeg,p.backLeg,-1),
    arms:p.arms.map((arm,i)=>carryArm(a.arms[i],arm,u))};
  // Solve both arms from one interpolated handle to keep a true rigid grip.
  if(p.weaponAngle!=null){
    const hand=mixPoint(a.arms[0].hand,p.arms[0].hand,u);
    const rotation=mix(a.weaponAngle,p.weaponAngle,u);
    art.weaponAngle=rotation;
    const [near,far]=art.arms;
    const two=p.champion==='varro'||p.champion==='orrin';
    if(two)fitHandle(near.shoulder,far.shoulder,hand,rotation);
    art.arms[0]=reach(near.shoulder,hand);
    if(two)art.arms[1]=reach(far.shoulder,offset(hand,55,0,rotation));
  }
  track.last=art;
  return art;
}

export function drawBoxer(d,f,b,time,still=false){
  if(!motionTracks.has(d))motionTracks.set(d,{});
  const p=displayPose(motionTracks.get(d),f.boxer,still),c=d.c;
  c.save();
  c.translate(p.x,p.ground);
  c.scale(p.k*(2.3-.31*p.jump),p.k*(.22-.052*p.jump));
  c.globalAlpha=1-.44*p.jump;
  const shadow=c.createRadialGradient(0,0,0,0,0,124);
  shadow.addColorStop(0,'#040307bb');shadow.addColorStop(.62,'#07030588');shadow.addColorStop(1,'#04030700');
  c.fillStyle=shadow;c.fillRect(-124,-124,248,248);
  c.restore();
  c.save();
  c.translate(p.x,p.y);
  c.scale(p.k*p.face,p.k);
  for(const {foot,angle} of [p.frontLeg,p.backLeg]){
    const pressure=unit((foot.y+83)/54)*(1-p.jump);
    if(!pressure)continue;
    c.save();
    c.translate(foot.x+21+17*Math.sin(angle),p.ground-p.y-1);
    c.scale(1,.19);
    const contact=c.createRadialGradient(0,0,3,0,0,62);
    contact.addColorStop(0,'#080504ec');
    contact.addColorStop(.57,'#070405a9');
    contact.addColorStop(1,'#110e0b00');
    c.globalAlpha=pressure;
    c.fillStyle=contact;c.fillRect(-62,-62,124,124);
    c.restore();
  }
  drawChampion(c,p,still?0:time,fighterSprites(b.champion??b.fight?.champion));
  c.restore();
}
