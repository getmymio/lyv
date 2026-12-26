import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createStore} from '../src/store.mjs';

function setup(t) {
  const dir=mkdtempSync(join(tmpdir(),'lyv-widgets-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  let now=1000000;
  const config={file:join(dir,'state.json'),time:()=>now};
  const store=createStore(config);
  const run=(cmd,mode='rehearsal')=>store.command(store.snapshot().revision,cmd,mode);
  const say=text=>run({type:'audience.submit',text,name:'river',platform:'twitch'});
  return {run,say,store,config,tick:ms=>now+=ms};
}

test('chat feed uses approved messages only, drops commands and expires on the room clock',t=>{
  const {store,run,say,tick}=setup(t);
  say('off screen');
  tick(1);
  run({type:'chatFeed.save',enabled:true,lines:2,platform:'twitch',seconds:20});
  run({type:'audience.filters',words:['blocked']});
  say('hello');say('next');say('!link 123456');say('blocked');
  run({type:'audience.submit',text:'other service',name:'crew',platform:'kick'});
  const out=store.output();
  assert.deepEqual(out.chatFeed.map(r=>r.text),['hello','next']);
  assert.deepEqual(Object.keys(out.chatFeed[0]).sort(),['expiresAt','name','platform','text']);
  assert.deepEqual(store.output('live').chatFeed,[]);
  say('another');
  assert.deepEqual(store.output().chatFeed.map(r=>r.text),['next','another']);
  tick(20001);
  assert.deepEqual(store.output().chatFeed,[]);
  assert.throws(()=>run({type:'chatFeed.save',enabled:true,lines:200,seconds:20,platform:'any'}));
});

test('counters preserve stable Mymio IDs, remain private until published, survive restart and reset',t=>{
  const {run,store,config}=setup(t);
  const rows=[{id:'counter-1',name:'Losses',value:5},{id:'counter-2',name:'Wins',value:-1}];
  run({type:'counter.import',counters:rows});
  assert.deepEqual(store.output().counters,[]);
  const id=rows[0].id;
  run({type:'counter.toggle',id,visible:true});
  run({type:'counter.adjust',id,operation:'add',amount:-3});
  assert.deepEqual(createStore(config).output().counters,[{id,name:'Losses',value:2}]);
  assert.deepEqual(store.output('live').counters,[]);
  assert.throws(()=>run({type:'counter.import',counters:rows}));
  assert.throws(()=>run({type:'counter.adjust',id,operation:'set',amount:1e9}));
  run({type:'counter.adjust',id,operation:'reset'});
  assert.equal(store.output().counters[0].value,0);
  run({type:'counter.remove',id});
  assert.deepEqual(store.output().counters,[]);
  assert.throws(()=>run({type:'counter.import',counters:[{id:'xxx',name:'Valid',value:1},{id:'yyy',name:'',value:0}]}));
  assert.equal(store.snapshot().room.counters.length,1);
});

test('approved commands update the selected counter with cooldown and cross-mode isolation',t=>{
  const {run,say,store,tick}=setup(t);
  const {id}=run({type:'counter.create',name:'Oops',value:0}).room.counters[0];
  run({type:'automation.save',label:'Oops',action:'counter',counterId:id,points:2,cooldown:5,phrase:'!oops',platform:'any'});
  run({type:'automation.switch',enabled:true});
  say('!oops');say('!oops');
  assert.equal(store.snapshot().room.counters[0].value,2);
  tick(5000);say('!oops');
  assert.equal(store.snapshot().room.counters[0].value,4);
  assert.throws(()=>run({type:'counter.remove',id}),/rule/i);
  assert.equal(store.snapshot('live').room.counters?.length??0,0);
});
