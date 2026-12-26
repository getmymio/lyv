import test from 'node:test';
import assert from 'node:assert/strict';
import {applyShow, initialShow, resolveTileAction} from '../src/show.mjs';

function workspace() {
  const model = {show: initialShow(1000), widgets: {timer: false}, featured: 'chat-1'};
  let now = 1000;
  let serial = 0;
  function apply(command) {
    const context = {now, id: () => `test-${++serial}`, apply};
    if (applyShow(model, command, context)) return true;
    if (command.type === 'widget.toggle') {
      model.widgets[command.id] = command.visible ?? !model.widgets[command.id];
      return true;
    }
    if (command.type === 'audience.feature') {
      model.featured = command.id;
      return true;
    }
    return false;
  }
  return {model, apply, advance: milliseconds => {now += milliseconds;}};
}

test('time enters each cue explicitly and an active plan stays intact', () => {
  const {model, apply, advance} = workspace();
  const {show} = model;
  assert.equal(apply({type: 'cue.start'}), true);
  assert.deepEqual(show.run, {planId: 'plan-weekly', index: 0, enteredAt: 1000});
  assert.throws(() => apply({type: 'cue.previous'}), /first cue/);
  assert.throws(() => apply({type: 'cue.start', planId: 'plan-interview'}), /End the current/);
  assert.throws(() => apply({type: 'plan.save', planId: show.planId, name: 'Rename', cues: [{title: 'Changed'}]}),
    /before editing/);
  advance(5000);
  apply({type: 'cue.next'});
  assert.deepEqual(show.run, {planId: 'plan-weekly', index: 1, enteredAt: 6000});
  advance(8000);
  apply({type: 'cue.reset'});
  assert.deepEqual(show.run, {planId: 'plan-weekly', index: 1, enteredAt: 14000});
  apply({type: 'cue.next'});
  assert.throws(() => apply({type: 'cue.next'}), /last cue/);
  apply({type: 'cue.end'});
  assert.equal(show.run, null);
});

test('portable plan inputs can be copied independently and reject malformed cues', () => {
  const {model, apply} = workspace();
  const {show} = model;
  const original = show.plans[0];
  const saved = JSON.parse(JSON.stringify(original));
  apply({type: 'plan.save', name: saved.name, cues: saved.cues});
  assert.notEqual(show.planId, original.id);
  assert.deepEqual(show.plans.at(-1).cues, original.cues);
  assert.throws(() => apply({type: 'plan.save', planId: show.planId, name: 'Too long', cues: [{title: 'Opening', seconds: Infinity}]}),
    /1 to 14400 seconds/);
  assert.throws(() => apply({type: 'plan.save', name: 'Duplicates', cues: [
    {id: 'same', title: 'Opening'}, {id: 'same', title: 'Ending'},
  ]}), /own ID/);
  assert.throws(() => apply({type: 'plan.delete', planId: original.id}), /saved setup/);
  apply({type: 'plan.delete', planId: show.planId});
  assert.equal(show.planId, original.id);
  assert.equal(show.plans.length, 2);
});

test('show setup restores actual pre-switch selection and rehearsal checks', () => {
  const {model, apply} = workspace();
  const {show} = model;
  apply({type: 'board.create', name: 'Extra controls'});
  const earlierBoard = show.boardId;
  apply({type: 'plan.select', planId: 'plan-interview'});
  apply({type: 'checklist.toggle', id: 'check-open', done: true});
  apply({type: 'setup.apply', setupId: 'setup-interview'});
  assert.equal(show.boardId, 'board-interview');
  assert.equal(show.checklist[0].id, 'check-interview-intro');
  apply({type: 'checklist.toggle', id: 'check-interview-intro'});
  apply({type: 'cue.start'});
  assert.throws(() => apply({type: 'setup.restore'}), /End the cue run/);
  assert.throws(() => apply({type: 'setup.apply', setupId: 'setup-weekly'}), /End the cue run/);
  apply({type: 'cue.end'});
  apply({type: 'setup.restore'});
  assert.equal(show.setupId, 'setup-weekly');
  assert.equal(show.planId, 'plan-interview');
  assert.equal(show.boardId, earlierBoard);
  assert.equal(show.checklist[0].done, true);
  apply({type: 'setup.apply', setupId: 'setup-interview'});
  assert.equal(show.checklist[0].done, true);
  apply({type: 'checklist.reset'});
  assert.equal(show.checklist[0].done, false);
});

test('Launchpad executes ordered actions atomically and refuses nested presses', () => {
  const {model, apply} = workspace();
  const {show} = model;
  apply({type: 'board.create', name: 'Rehearsal', tiles: [
    {id: 'button-open', label: 'Open the show', commands: [
      {type: 'widget.toggle', id: 'timer', visible: true},
      {type: 'cue.start', planId: 'plan-weekly'},
      {type: 'cue.next'},
    ]},
    {id: 'button-broken', label: 'Invalid sequence', commands: [
      {type: 'audience.feature', id: null},
      {type: 'widget.toggle', id: 'timer', visible: false},
      {type: 'cue.start'},
    ]},
  ]});
  apply({type: 'tile.press', tileId: 'button-open'});
  assert.equal(model.widgets.timer, true);
  assert.equal(model.show.run.index, 1);
  const before = structuredClone(model);
  assert.throws(() => apply({type: 'tile.press', tileId: 'button-broken'}), /End the current/);
  assert.deepEqual(model, before);
  assert.throws(() => apply({type: 'board.save', boardId: show.boardId, name: 'Recursive', tiles: [
    {label: 'Press itself', commands: [{type: 'tile.press', tileId: 'another'}]},
  ]}), /cannot be assigned/);
  assert.equal(apply({type: 'another.domain'}), false);
});

test('hold and toggle tiles run one branch and keep their position after a failed command', () => {
  const {model,apply} = workspace();
  apply({type:'board.create',name:'Operator board',tiles:[
    {id:'hold',label:'Timer button',behavior:'hold',commands:[{type:'widget.toggle',id:'timer',visible:true}],
      alternateCommands:[{type:'widget.toggle',id:'timer',visible:false}]},
    {id:'turn',label:'Cue run switch',behavior:'toggle',commands:[{type:'widget.toggle',id:'timer',visible:true}],
      alternateCommands:[{type:'widget.toggle',id:'timer',visible:false},{type:'cue.end'}]},
  ]});
  apply({type:'tile.press',tileId:'hold'});
  assert.equal(model.widgets.timer,true);
  apply({type:'tile.press',tileId:'hold',gesture:'hold'});
  assert.equal(model.widgets.timer,false);
  apply({type:'tile.press',tileId:'turn'});
  const board = () => model.show.boards.find(item => item.id === model.show.boardId);
  assert.equal(board().tiles.find(item => item.id === 'turn').next,'alternate');
  apply({type:'board.save',boardId:board().id,name:'Renamed board',tiles:board().tiles});
  assert.throws(() => apply({type:'tile.press',tileId:'turn'}),/Start a cue plan/);
  assert.equal(model.widgets.timer,true);
  assert.equal(board().tiles.find(item => item.id === 'turn').next,'alternate');
  apply({type:'cue.start'});
  apply({type:'tile.press',tileId:'turn'});
  assert.equal(model.widgets.timer,false);
  assert.equal(board().tiles.find(item => item.id === 'turn').next,undefined);
});

test('cycle and momentary controls select and reset their exact local lanes', () => {
  const {model,apply} = workspace();
  const widget = (id,visible) => ({type:'widget.toggle',id,visible});
  apply({type:'board.create',name:'More controls',tiles:[
    {id:'show-cycle',label:'Three screens',behavior:'toggle',commands:[widget('sponsor',true)],
      alternateCommands:[widget('clock',true)],variants:[{label:'Clear sponsor',commands:[widget('sponsor',false)]}]},
    {id:'push-clock',label:'Hold clock',behavior:'momentary',commands:[widget('clock',true)],alternateCommands:[widget('clock',false)]},
  ]});
  const active = () => model.show.boards.find(board => board.id === model.show.boardId);
  apply({type:'tile.press',tileId:'show-cycle'});
  assert.equal(model.widgets.sponsor,true);
  apply({type:'tile.press',tileId:'show-cycle'});
  assert.equal(model.widgets.clock,true);
  assert.equal(active().tiles[0].next,2);
  apply({type:'board.save',boardId:active().id,name:'New name',tiles:active().tiles});
  assert.equal(active().tiles[0].next,2);
  apply({type:'tile.press',tileId:'show-cycle'});
  assert.equal(model.widgets.sponsor,false);
  assert.equal(active().tiles[0].next,undefined);
  assert.throws(() => apply({type:'tile.press',tileId:'push-clock'}),/gesture/u);
  apply({type:'tile.press',tileId:'push-clock',gesture:'down'});
  assert.equal(model.widgets.clock,true);
  apply({type:'tile.press',tileId:'push-clock',gesture:'up'});
  assert.equal(model.widgets.clock,false);
});

test('legacy cue notes, scene hints and full scripts survive save without operating OBS', () => {
  const {model,apply} = workspace();
  const cue = {id:'legacy',title:'Opening',notes:'Private notes',script:'x'.repeat(5000),seconds:14400,scene:'Holding'};
  apply({type:'plan.save',name:'From Mymio',cues:[cue]});
  assert.deepEqual(model.show.plans.at(-1).cues,[cue]);
  for (const extra of [{seconds:14401},{notes:'x'.repeat(2401)},{scene:'x'.repeat(257)},{script:'x'.repeat(5001)}]) {
    assert.throws(()=>apply({type:'plan.save',name:'Invalid',cues:[{...cue,...extra}]}));
  }
  apply({type:'cue.start',planId:model.show.plans.at(-1).id});
  assert.equal(model.show.run.index,0);
});

test('desktop production buttons retain exactly the configured names and operations', () => {
  const {model,apply}=workspace();
  const obs=(operation,params={})=>({type:'integration.run',target:'obs',operation,...params});
  const actions=[obs('studio.preview',{scene:'Interview'}),obs('studio.take',{scene:'Interview'}),
    obs('audio.toggle',{source:'Mic'}),obs('source.hide',{scene:'Interview',source:'Camera'}),
    obs('media.restart',{source:'Opening'}),obs('replay.save'),
    ...['add','set','reset'].map(operation=>({type:'counter.adjust',id:'wins',operation,amount:operation==='reset'?0:-3}))];
  const make=rows=>({type:'board.create',name:'Production',tiles:rows.map((a,i)=>({label:'Action '+i,id:'act-'+i,commands:[a]}))});
  apply(make(actions));
  for (const [i,action] of actions.entries()) assert.deepEqual(resolveTileAction(model,{tileId:'act-'+i}).actions,[action]);
  for (const bad of [obs('studio.take'),obs('source.toggle',{source:'Camera'}),obs('audio.mute'),obs('media.delete'),
    {...actions[6],amount:1e9},{...actions[6],operation:'remove'},{...actions[6],amount:.1}]) assert.throws(()=>apply(make([bad])));
});

test('desktop integration actions stay separate and advance only on an authorized matching commit', () => {
  const {model,apply} = workspace();
  const first = {type:'integration.run',target:'obs',operation:'scene',scene:'Interview'};
  const second = {type:'integration.run',target:'guest',operation:'mute',id:'guest-1',muted:true};
  assert.throws(() => apply({type:'board.create',name:'Bad mix',tiles:[{label:'Mix',commands:[first,{type:'graphic.take'}]}]}),/only action/u);
  assert.throws(() => apply({type:'board.create',name:'Bad hold',tiles:[{label:'Live',behavior:'momentary',commands:[first],alternateCommands:[second]}]}),/Momentary buttons/u);
  apply({type:'board.create',name:'Live board',tiles:[{id:'live',label:'Live',behavior:'toggle',commands:[first],alternateCommands:[second]}]});
  const press = {type:'tile.press',tileId:'live'};
  assert.deepEqual(resolveTileAction(model,press).integration,first);
  assert.throws(() => apply(press),/live operator/u);
  const receipt = {...press,type:'tile.commit-external',action:first};
  assert.throws(() => apply(receipt),/Only Lyv!/u);
  assert.throws(() => applyShow(model,{...receipt,action:second},{externalCommit:true}),/button changed/u);
  assert.equal(applyShow(model,receipt,{externalCommit:true}),true);
  assert.deepEqual(resolveTileAction(model,press).integration,second);
});

test('pinned shortcuts are checked on all boards and failed edits leave boards intact', () => {
  const {model,apply} = workspace();
  const pinned = {id:'pin',label:'Pinned timer',pinned:true,shortcut:'T',commands:[{type:'widget.toggle',id:'timer',visible:true}]};
  apply({type:'board.save',boardId:'board-main',name:'Stream controls',tiles:[pinned]});
  assert.equal(model.show.boards[0].tiles[0].shortcut,'t');
  apply({type:'board.select',boardId:'board-interview'});
  apply({type:'tile.press',boardId:'board-main',tileId:'pin'});
  assert.equal(model.widgets.timer,true);
  assert.throws(() => apply({type:'board.save',boardId:'board-interview',name:'Interview',tiles:[{...pinned,id:'duplicate',pinned:false}]}),
    /Use each shortcut once/);
  assert.equal(model.show.boards[1].name,'Interview controls');
  assert.throws(() => apply({type:'board.save',boardId:'board-interview',name:'Interview',tiles:Array.from({length:12},(_,index) =>
    ({...pinned,id:'tile-'+index,pinned:false,shortcut:''}))}),/more than 12 buttons including pinned/);
  assert.equal(model.show.boards[1].tiles.length,2);
});

test('setup updates preserve current selection and block deletion of referenced resources', () => {
  const {model, apply} = workspace();
  const {show} = model;
  apply({type: 'setup.save', setupId: 'setup-weekly', name: 'Friday setup',
    planId: 'plan-weekly', boardId: 'board-interview', checklist: [{label: 'Check the first graphic'}]});
  assert.equal(show.boardId, 'board-main');
  assert.equal(show.checklist[0].label, 'Check the first graphic');
  apply({type: 'setup.apply', setupId: 'setup-weekly'});
  const prior = structuredClone(show.prior);
  assert.equal(show.boardId, 'board-interview');
  apply({type: 'setup.apply', setupId: 'setup-weekly'});
  assert.deepEqual(show.prior, prior);
  assert.throws(() => apply({type: 'board.delete', boardId: 'board-interview'}), /saved setup/);
  apply({type: 'setup.restore'});
  assert.equal(show.boardId, 'board-main');
});
