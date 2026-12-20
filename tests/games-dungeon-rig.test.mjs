import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../public/vendor/three/three.core.min.js';
import {rigLibrary} from '../public/games/dungeon-rig.js';
import {design} from '../public/games/atlas.js';
import {scenes} from '../public/games/legends.js';
import {dungeon} from '../src/games/dungeon.mjs';

// Test binding and animation independently of a graphics device or PNG decoder.
function library(){
 const material=new T.MeshBasicMaterial();
 return rigLibrary({get:()=>({material,geometry:()=>new T.PlaneGeometry(1,1,16,16).translate(0,.5,.16)}),
    dispose:()=>material.dispose()});
}
const context={n:1,action:'skill',travel:1,down:false,hurt:3,revived:false,index:0,hit:5,attack:4,danger:true,blocked:false,dead:false};
function transforms(rig,phase,extra={}){
 rig.pose(2,{...context,phase,...extra});
 rig.mesh.updateMatrixWorld(true);
 const values=rig.mesh.skeleton.bones.flatMap(b=>b.matrixWorld.toArray());
 assert.ok(values.every(Number.isFinite));
 return values;
}
test('each hero shares its outfit mesh but has independent joints and repeatable motion',()=>{
 const lib=library();
 for(const role of ['warden','seeker','mender','ranger'])for(const path of ['base','grace','force']){
   const key='dungeon:'+role+':'+path,A=lib.create(key),B=lib.create(key+':right');
   assert.equal(A.mesh.geometry,B.mesh.geometry);
   assert.notEqual(A.mesh.skeleton,B.mesh.skeleton);
   assert.equal(A.mesh.skeleton.bones.length,14);
   const attrs=A.mesh.geometry.attributes;
   for(let i=0;i<attrs.position.count;i++){
     let sum=0;
     for(let k=0;k<4;k++){
       assert.ok(attrs.skinIndex.getComponent(i,k)<14);
       sum+=attrs.skinWeight.getComponent(i,k);
     }
     assert.ok(Math.abs(sum-1)<.00001);
   }
   const rest=transforms(A,Infinity);
   assert.notDeepEqual(transforms(A,.55),rest);
   assert.notDeepEqual(transforms(A,1.15,{action:'dodge'}),rest);
   assert.notDeepEqual(transforms(A,Infinity,{down:true}),rest);
   assert.deepEqual(transforms(A,Infinity),rest);
   assert.deepEqual(transforms(B,Infinity),rest);
   A.dispose();B.dispose();
 }
 lib.dispose();
});
test('each creature attacks, reacts to damage and falls, and the chest opens on search',()=>{
 const lib=library();
 for(const kind of ['Wraith','Arachnid','Golem','Wyrm','Dragon']){
   const rig=lib.create('dungeon:'+kind),idle=transforms(rig,Infinity);
   for(const phase of [.75,1.15])assert.notDeepEqual(transforms(rig,phase),idle,kind);
   assert.notDeepEqual(transforms(rig,1.54,{dead:true}),idle);
   rig.dispose();
 }
 const chest=lib.create('dungeon:chest');
 assert.notDeepEqual(transforms(chest,.85,{open:true}),transforms(chest,.85,{open:false}));
 chest.dispose();lib.dispose();
});
test('the same resolved order is shown only during its combat window on both layouts',()=>{
 const s=dungeon.create({random:()=>0}),player={key:'1'};
 dungeon.join(s,player);dungeon.act(s,'!search',{player});
 const {scene}=dungeon.view(s);
 for(const portrait of [false,true]){
   const view={...scene,crew:[],viewport:portrait?{w:900,h:1600,portrait}:{w:1200,h:675,portrait}};
   const during=design(scenes.dungeon,{...view,present:true}),after=design(scenes.dungeon,{...view,present:false});
   assert.equal(during.encounter.combat.turn,1);
   assert.equal(after.encounter.combat,null);
   assert.ok(during.marks.some(m=>m.type==='dungeon:chest'&&m.meta?.open));
   assert.ok(after.marks.some(m=>m.type==='dungeon:loot'));
 }
});
test('victory keeps the completed turn number on the stream',()=>{
 for(const t of [36,59]){
   const state=dungeon.create({random:()=>0}),player={key:'1'};
   dungeon.join(state,player);
   Object.assign(state,{t,floor:6,boss:true,dragon:1,engaged:true});
   const result=dungeon.act(state,'!cast',{player});
   assert.equal(result.end,'won');
   assert.equal(dungeon.view(state).stats[1],'Turn '+(t+1)+'/60');
 }
});
