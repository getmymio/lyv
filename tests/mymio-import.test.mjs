import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {createStore} from '../src/store.mjs';
import {prepareImport} from '../public/mymio-import.js';

const tile=(id,steps)=>({id,label:id,steps});
const source={
  secret:'do-not-copy',stream_counters:[{name:'Wins',value:4,id:'wins',private:'do-not-copy'}],
  launchpad_boards:[{id:'show-board',name:'On air',tiles:[
    tile('count',[{action:'counter_adjust',counter_id:'wins',operation:'add',amount:1}]),
    tile('unsafe',[{action:'countdown_control',operation:'reset'},{action:'quick_voice',text:'do-not-copy'}]),
    {...tile('mute',[{action:'obs_mute',source:'Mic',value:true}]),behavior:'toggle',
      primary_option_label:'Off',toggle_options:[{label:'On',steps:[{action:'obs_mute',source:'Mic',value:false}]}]},
  ]}],
  cue_cards:{plans:[{title:'Run of show',setup:{secrets:'do-not-copy'},cues:[
    {title:'Intro',scene:'Cam',notes:'Roll tape',script:'a'.repeat(5000),seconds:14400},
  ]}]}
};

function setup(t) {
  const dir=mkdtempSync(join(tmpdir(),'lyv-import-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  return createStore({file:join(dir,'state.json')});
}

test('migration copies only safe data and complete buttons, preserving selected boards and cue plans',t=>{
  const store=setup(t),old=store.snapshot();
  const {command,skipped}=prepareImport(source,old);
  assert.doesNotMatch(JSON.stringify(command),/do-not-copy/);
  assert.match(skipped.join(' '),/quick_voice/);
  assert.match(skipped.join(' '),/setup/);
  const {room,show}=store.command(0,command);
  assert.equal(room.counters[0].visible,false);
  assert.equal(show.boardId,old.show.boardId);
  assert.equal(show.planId,old.show.planId);
  assert.equal(show.plans.at(-1).cues[0].notes,'Roll tape');
  assert.equal(show.plans.at(-1).cues[0].scene,'Cam');
  const board=show.boards.at(-1);
  assert.equal(board.tiles.length,2);
  assert.equal(board.tiles[1].alternateCommands[0].operation,'audio.unmute');
  assert.equal(store.command(1,{type:'tile.press',tileId:'count',boardId:board.id,gesture:'tap'}).room.counters[0].value,5);
  assert.equal(store.snapshot('live').room.counters?.length??0,0);
  assert.throws(()=>store.command(2,command),/already|existing/);
  const repeat=prepareImport(source,store.snapshot());
  assert.equal(repeat.command.boards.length+repeat.command.counters.length+repeat.command.plans.length,0);
});

test('migration rejects an invalid batch without altering any existing data',t=>{
  const store=setup(t),before=store.snapshot();
  const {command}=prepareImport(source,before);
  command.boards[0].tiles[0].commands=[{type:'audience.submit'}];
  assert.throws(()=>store.command(0,command));
  assert.equal(store.snapshot().revision,0);
  assert.equal(store.snapshot().room.counters,undefined);
});

test('older single-board format converts without automatically binding a live shortcut',t=>{
  const store=setup(t);
  const {command}=prepareImport({launchpad_board:{tiles:[{...tile('cam',[{action:'obs_scene',scene:'Cam'}]),shortcut:'A',sticky:true}]}},store.snapshot());
  const board=store.command(0,command).show.boards.at(-1);
  assert.equal(board.tiles[0].commands[0].scene,'Cam');
  assert.equal(board.tiles[0].pinned,undefined);
  assert.equal(board.tiles[0].shortcut,undefined);
});
