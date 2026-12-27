import {test} from 'node:test';
import assert from 'node:assert/strict';
import {boxerPose,displayPose} from '../public/games/boss-boxer.js';
import {champions} from '../public/games/boss-champions.js';

const gap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const pose=(fight,t,tall=false,champion='jinra')=>boxerPose({fight,champion},t,tall);
const action=name=>({name,started:0,hitAt:105,activeUntil:360,endsAt:580});

// 1. The stance boot carries the weight in world space until the other
//    returns. A transition through the centre of the stage must not pop.
test('the supporting boot holds the floor during a forward step',()=>{
  for(const tall of [false,true])for(const facing of [1,-1]){
    let previous;
    for(let t=0;t<=1000;t+=5){
      const p=pose({facing,x:(t/500-1)*facing,vx:2*facing},t,tall);
      const legs=[p.frontLeg,p.backLeg].map(l=>({x:p.x+l.foot.x*p.k*facing,y:l.foot.y}));
      assert.ok(legs.some(l=>Math.abs(l.y+29)<.01),'floating at '+t);
      if(previous)assert.ok(legs.some((l,i)=>gap(l,previous[i])<.06),'both feet slide at '+t);
      previous=legs;
    }
  }
});

// 2. Contact is still the maximum extension key. A planted strike has
//    a weight transfer and the glove starts to return before recovery.
test('a punch drives through the legs and rolls off its contact frame',()=>{
  const f={move:action('jab')};
  const chamber=pose(f,39),contact=pose(f,105),carry=pose(f,300);
  assert.equal(contact.strike,1);
  assert.ok(contact.hip.x-chamber.hip.x>28);
  assert.ok(gap(contact.arms[1].hand,carry.arms[1].hand)>35);
  assert.ok(gap(contact.frontLeg.foot,chamber.frontLeg.foot)<1);
});

// At a live A A S cancel, the original arm keeps its momentum through the
// wind-up. The new move always reaches the same hit pose at every frame rate.
test('combos blend across cancels without delaying attacks or sharing history between cameras',()=>{
  for(const {id} of champions)for(const tall of [false,true]){
    const sample=(name,t,started)=>pose({move:{...action(name),started,hitAt:started+60}},t,tall,id);
    const track={};
    const before=displayPose(track,sample('jab',160,0));
    const replacement=sample('cross',165,165);
    const cancel=displayPose(track,replacement);
    assert.ok(gap(cancel.arms[1].hand,before.arms[1].hand)<.1);
    assert.equal(displayPose({},replacement),replacement);
    for(let t=175;t<225;t+=5){
      const shown=displayPose(track,sample('cross',t,165));
      for(const a of shown.arms){
        assert.ok(Math.abs(gap(a.shoulder,a.elbow)-104)<.01);
        assert.ok(Math.abs(gap(a.elbow,a.hand)-112)<.01);
      }
      if(id==='varro'||id==='orrin')assert.ok(Math.abs(gap(shown.arms[0].hand,shown.arms[1].hand)-55)<.1);
    }
    const contact=sample('cross',225,165);
    assert.equal(displayPose(track,contact),contact);
    assert.equal(displayPose(track,replacement),replacement,'seeking resets interpolation');
  }
});

test('releasing guard and turning transfers the weight without popping the planted boots',()=>{
  for(const tall of [false,true]){
    const track={};
    displayPose(track,pose({facing:1,guard:true,crouch:true},0,tall));
    const begin=displayPose(track,pose({facing:1,guard:true,crouch:true},40,tall));
    const end=pose({facing:-1},60,tall),turn=displayPose(track,end);
    assert.ok(turn.hip.y> end.hip.y&&turn.hip.y<begin.hip.y);
    assert.ok(Math.abs(turn.frontLeg.foot.x+begin.backLeg.foot.x)<6);
    const done=pose({facing:-1},140,tall);
    assert.equal(displayPose(track,done),done);
  }
});

test('the quarry hammer and execution axe strike the stage without passing through it',()=>{
  // Distal edge distances measured from the grip on the equipment sheet.
  for(const [id,radius] of [['brann',283],['orrin',353]]){
    let nearest=-Infinity;
    for(let t=0;t<=580;t+=5){
      const p=pose({move:action('signature')},t,false,id);
      const tip=p.arms[0].hand.y+Math.sin(p.weaponAngle)*radius;
      nearest=Math.max(nearest,tip);
    }
    assert.ok(nearest>=-16&&nearest<=0,id+' tip '+nearest);
  }
});

// 3. Neither arm stretches or locks, and both grips stay fixed on the
//    haft for the whole arc, including the change of direction after impact.
test('nine fighters keep both limb lengths and weapon sockets through every transition',()=>{
  for(const {id} of champions)for(const tall of [false,true]){
    for(const name of ['jab','cross','heavy','grab','rush','launcher','flurry','super','sweep','air','kick','signature','dash','alternate','breaker','wheel']){
      const f={move:action(name)};
      for(let t=0;t<=580;t+=5){
        const p=pose(f,t,tall,id);
        for(const a of p.arms){
          assert.ok(Math.abs(gap(a.shoulder,a.elbow)-104)<.01);
          assert.ok(Math.abs(gap(a.elbow,a.hand)-112)<.01);
          assert.ok(a.flex>=20&&a.flex<=148,id+' '+name+' flex '+a.flex);
        }
        for(const l of [p.frontLeg,p.backLeg]){
          assert.ok(Math.abs(gap(l.hip,l.knee)-145)<.01);
          assert.ok(Math.abs(gap(l.foot,l.knee)-145)<.01);
        }
        if(id==='varro'||id==='orrin'){
          const [near,far]=p.arms;
          assert.ok(Math.abs(gap(near.hand,far.hand)-55)<.1,id+' '+name+' grip at '+t);
          const {weaponAngle:r}=p;
          assert.ok(Math.abs(far.hand.x-near.hand.x-55*Math.cos(r))<.1,id+' grip wandered in x');
          assert.ok(Math.abs(far.hand.y-near.hand.y-55*Math.sin(r))<.1,id+' grip wandered in y');
        }
      }
    }
  }
});

// 4. The weight shifts within the stance. Idle breathing never draws the
// boots together, buckles a knee or sends the high bell behind the HUD.
test('nine distinct guard stances keep their soles down and breathe without sliding',()=>{
  const widths=new Set();
  for(const {id} of champions)for(const tall of [false,true]){
    const first=pose({},0,tall,id);
    widths.add(Math.round(first.frontLeg.foot.x-first.backLeg.foot.x));
    let motion=0;
    for(let t=0;t<6000;t+=53){
      const p=pose({},t,tall,id);
      motion=Math.max(motion,gap(p.head,first.head));
      for(const key of ['frontLeg','backLeg']){
        assert.ok(gap(p[key].foot,first[key].foot)<.1,id+' idle foot slid');
        assert.ok(Math.abs(p[key].foot.y+29)<.1,id+' sole lifted');
      }
      assert.ok(p.backLeg.knee.x<p.backLeg.hip.x+24,id+' knee buckled');
      assert.ok(pose({y:1},t,tall,id).targets.high.y>(tall?202:115),id+' bell clipped');
    }
    assert.ok(motion>5&&motion<40,id+' idle motion '+motion);
  }
  assert.equal(widths.size,9);
});

// 5. The heel travels through an arc on the same planted leg. A linear
// path through the hip used to reverse the knee in a single frame.
test('heel wheel strikes both sides and retracts without flipping the knee',()=>{
  const move={name:'wheel',started:0,hitAt:85,activeUntil:435,endsAt:645};
  for(const {id} of champions)for(const tall of [false,true]){
    let last,front=-Infinity,back=Infinity;
    for(let t=0;t<=645;t+=5){
      const p=pose({move},t,tall,id);
      const {foot,knee}=p.frontLeg;
      front=Math.max(front,foot.x-p.hip.x);
      back=Math.min(back,foot.x-p.hip.x);
      if(last)assert.ok(gap(knee,last)<56,id+' knee flipped at '+t);
      last=knee;
      assert.ok(p.backLeg.foot.y<=-28.99,id+' planted boot');
    }
    assert.ok(front>295&&back< -187,id+' incomplete sweep');
  }
});

test('the shoulder ram drives ahead of guard and each alternate has a unique contact',()=>{
  const moves=new Set();
  for(const {id} of champions)for(const tall of [false,true]){
    const f={move:action('breaker')};
    const ram=pose(f,105,tall,id),guard=pose({},105,tall,id);
    assert.ok(ram.hip.x>guard.hip.x+12,id+' weight transfer');
    assert.ok(ram.hip.y>guard.hip.y+12,id+' ram stance');
    const alt={move:action('alternate')};
    const contact=pose(alt,105,tall,id);
    moves.add(contact.signature);
    assert.notEqual(contact.signature,pose({move:action('signature')},105,tall,id).signature);
    const back=pose(alt,579,tall,id),rest=pose({},580,tall,id);
    for(let arm=0;arm<2;arm++){
      assert.ok(gap(back.arms[arm].hand,rest.arms[arm].hand)<3,id+' abrupt recovery');
    }
    if(id==='varro'){
      const mid=pose(alt,211,tall,id);
      assert.ok(Math.cos(contact.weaponAngle)>.85&&Math.cos(mid.weaponAngle)<-.85);
    }
  }
  assert.equal(moves.size,9);
});

test('Soryn protects his chin with the off hand and retracts it on a spear thrust',()=>{
  for(const tall of [true,false]){
    const thrust=pose({move:action('alternate')},105,tall,'sova');
    for(let t=0;t<5500;t+=83){
      const guard=pose({},t,tall,'sova');
      const off=guard.arms[1];
      assert.ok(off.hand.y<off.shoulder.y&&off.elbow.y>off.hand.y);
      assert.ok(off.hand.x>guard.head.x&&off.hand.x-guard.head.x<150);
      assert.ok(thrust.arms[1].hand.x<off.hand.x-80);
      assert.ok(thrust.arms[0].hand.x>guard.arms[0].hand.x+60);
    }
  }
});
