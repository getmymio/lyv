import {randomUUID} from 'node:crypto';
import {closeSync, lstatSync, mkdirSync, openSync, readFileSync, renameSync, rmSync, writeFileSync} from 'node:fs';
import {dirname} from 'node:path';

import {applyRoom, initialRoom, projectRoom} from './room.mjs';
import {validStreamWidgets} from './stream-widgets.mjs';
import {applyShow, initialShow} from './show.mjs';

const FORMAT_VERSION = 1;

export class WorkspaceError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function save(file, value) {
  mkdirSync(dirname(file), {recursive: true});
  const staged = `${file}.${randomUUID()}.tmp`;
  try {
    writeFileSync(staged, JSON.stringify(value, null, 2) + '\n', {flag: 'wx', flush: true, mode: 0o600});
    renameSync(staged, file);
  } finally {
    rmSync(staged, {force: true});
  }
}

export const workspaceMode = value => value === 'live' ? 'live' : 'rehearsal';
const fixtureActions = new Set(['audience.submit','audience.review','audience.feature','poll.vote',
  'broadcast.start','broadcast.end','destination.set']);

function liveChecklist(show) {
  const update = items => items.map(item => {
    if (item.id === 'check-board' && item.label === 'Try the show buttons in rehearsal') return {...item,label:'Check the Live Launchpad controls'};
    if (item.id === 'check-destinations' && item.label === 'Check the simulated destinations') return {...item,label:'Check channel connections in Live desk'};
    return item;
  });
  if (show.checklist) show.checklist = update(show.checklist);
  for (const setup of show.setups) if (Array.isArray(setup.checklist)) setup.checklist = update(setup.checklist);
  if (Array.isArray(show.prior?.checklist)) show.prior.checklist = update(show.prior.checklist);
}

function liveWorkspace(rehearsal, now) {
  const show = structuredClone(rehearsal.show);
  show.run = null;
  show.prior = null;
  show.checklist = (show.checklist ?? []).map(item => ({...item,done:false}));
  const room = initialRoom(now);
  room.messages = [];
  room.viewers = [];
  room.destinations = [];
  room.stats.received = 0;
  room.schedule = rehearsal.room.schedule.filter(item => item.status === 'planned').map(item => ({...item,destinations:[]}));
  room.filters = structuredClone(rehearsal.room.filters);
  if (rehearsal.room.automation) {
    room.automation = {enabled:false,runs:[],rules:rehearsal.room.automation.rules.map(item => ({...item,lastAt:null}))};
  }
  for (const [key,widget] of Object.entries(rehearsal.room.widgets)) room.widgets[key] = {...widget,visible:false};
  room.widgets.timer = {...room.widgets.timer,endsAt:null,remaining:room.widgets.timer.duration};
  room.widgets.goal.value = 0;
  if (rehearsal.room.quiz) room.quiz = {...structuredClone(rehearsal.room.quiz),game:null,visible:false};
  for (const key of ['publications','liveRecaps']) if (Array.isArray(rehearsal.room[key])) room[key] = structuredClone(rehearsal.room[key]);
  return {show,room,audit:[]};
}

function validWorkspace(state) {
  const show = state?.show;
  const room = state?.room;
  const object = item => item && typeof item === 'object' && !Array.isArray(item);
  const objects = value => Array.isArray(value) && value.every(object);
  const strings = value => Array.isArray(value) && value.every(item => typeof item === 'string');
  const quiz = room?.quiz;
  const game = quiz?.game;
  const run = show?.run;
  return objects(show?.plans) && show.plans.every(plan => objects(plan.cues)) &&
    objects(show.boards) && show.boards.every(board => objects(board.tiles) && board.tiles.every(tile => objects(tile.commands))) &&
    objects(show.setups) && show.setups.every(setup => objects(setup.checklist)) && objects(show.checklist) &&
    (!run || object(run) && Number.isInteger(run.index) && Boolean(show.plans.find(plan => plan.id === run.planId)?.cues[run.index])) &&
    objects(room?.schedule) && validStreamWidgets(room) && objects(room.messages) && objects(room.destinations) &&
    strings(room.filters?.words) && strings(room.viewers) &&
    (!room.poll || object(room.poll) && objects(room.poll.options) && strings(room.poll.voters)) &&
    object(room.widgets) && ['timer','goal','lowerThird'].every(id => object(room.widgets[id])) &&
    Object.values(room.widgets).every(object) && object(room.stats) && objects(state.audit) &&
    (!room.recap || objects(room.recap)) && (!room.publications || objects(room.publications)) && (!room.liveRecaps || objects(room.liveRecaps)) &&
    (!room.automation || objects(room.automation.rules) && objects(room.automation.runs)) &&
    (!quiz || objects(quiz.questions) && quiz.questions.every(question => strings(question.options)) && objects(quiz.teams) &&
      (!game || object(game) && Number.isInteger(game.index) && Boolean(quiz.questions[game.index]) && objects(game.teams)));
}

function validState(state) {
  return state?.format === FORMAT_VERSION && Number.isSafeInteger(state.revision) && state.revision >= 0 &&
    validWorkspace(state) && (state.program === undefined || validWorkspace(state.program));
}

function load(file, now) {
  try {
    const state = JSON.parse(readFileSync(file, 'utf8'));
    if (!validState(state)) {
      throw new Error('Workspace data has an unsupported format.');
    }
    return state;
  } catch (error) {
    if (error.code !== 'ENOENT') throw new Error(`Could not load the workspace. ${error.message}`, {cause: error});
    return {format: FORMAT_VERSION, revision: 0, show: initialShow(now), room: initialRoom(now), audit: []};
  }
}

function withWriteLock(file, run) {
  mkdirSync(dirname(file), {recursive:true});
  const lock = `${file}.lock`;
  let handle;
  try { handle = openSync(lock,'wx',0o600); }
  catch (error) {
    if (error.code !== 'EEXIST') throw error;
    try {
      const info = lstatSync(lock);
      if (!info.isFile() || Date.now()-info.mtimeMs < 30000 || info.size > 20) {
        throw new WorkspaceError(409,'Another Lyv! process is saving this workspace. Try again.');
      }
      const owner = Number(readFileSync(lock,'utf8'));
      if (!Number.isSafeInteger(owner) || owner < 1) throw new WorkspaceError(409,'Lyv! could not identify the workspace save lock.');
      try {
        process.kill(owner,0);
        throw new WorkspaceError(409,'Another Lyv! process is saving this workspace. Try again.');
      } catch (failure) {
        if (failure.code !== 'ESRCH') throw failure;
      }
      const current = lstatSync(lock);
      if (current.mtimeMs !== info.mtimeMs || current.ino !== info.ino) throw new WorkspaceError(409,'The workspace changed while checking its save lock. Try again.');
      rmSync(lock);
      handle = openSync(lock,'wx',0o600);
    } catch (failure) {
      if (failure.code === 'EEXIST' || failure.code === 'ENOENT') throw new WorkspaceError(409,'Another Lyv! process is saving this workspace. Try again.');
      throw failure;
    }
  }
  try {
    writeFileSync(handle,String(process.pid));
    return run();
  } finally {
    closeSync(handle);
    rmSync(lock,{force:true});
  }
}

export function createStore({file, time = Date.now, createId = randomUUID}) {
  const prepare = (value, now) => {
    const program = value.program ?? liveWorkspace(value,now);
    liveChecklist(program.show);
    return {...value,program};
  };
  let state = prepare(load(file,time()),time());
  const branch = (value,mode) => mode === 'live' ? value.program : value;
  const snapshot = mode => {
    const {show,room,audit} = branch(state,mode);
    return {format:state.format,revision:state.revision,...structuredClone({show,room,audit}),clock:time(),mode:workspaceMode(mode)};
  };
  function mutate(callback) {
    try {
      return withWriteLock(file,() => {
        const now = time();
        const stored = prepare(load(file,now),now);
        if (stored.revision !== state.revision) state = stored;
        const next = callback(structuredClone(state),now);
        next.revision = state.revision + 1;
        save(file,next);
        state = next;
      });
    } catch (error) {
      if (error instanceof WorkspaceError) throw error;
      throw new WorkspaceError(507, `Lyv! could not save the workspace. ${error.code === 'ENOSPC' ? 'Check available disk space.' : 'Check access to the workspace folder.'}`);
    }
  }
  function checkRevision(revision) {
    if (revision !== state.revision) throw new WorkspaceError(409, 'Another change was saved first. The workspace has been refreshed. Review and try again.');
  }
  return {
    snapshot,
    output: (mode,messages) => projectRoom(branch(state,mode), time(),messages),
    recordLive(key, value) {
      mutate(next => {
        next.program.room[key] = structuredClone(value);
        return next;
      });
    },
    backup() { return {product:'Lyv! by Mymio',format:1,createdAt:time(),workspace:structuredClone(state)}; },
    restore(revision,backup) {
      if (backup?.product !== 'Lyv! by Mymio' || backup.format !== 1 || !validState(backup.workspace)) {
        throw new WorkspaceError(422,'Choose a complete Lyv! workspace backup.');
      }
      mutate((previous,now) => {
        checkRevision(revision);
        const replaced = prepare(structuredClone(backup.workspace),now);
        for (const widget of Object.values(replaced.program.room.widgets)) widget.visible = false;
        if (replaced.program.room.graphics) replaced.program.room.graphics.program = null;
        if (replaced.program.room.quiz) replaced.program.room.quiz.visible = false;
        replaced.program.room.featured = null;
        replaced.program.show.run = null;
        return replaced;
      });
      return snapshot();
    },
    command(revision, command, mode, {externalCommit = false, claimMessage} = {}) {
      mutate((value,now) => {
        checkRevision(revision);
        const next = branch(value,mode);
        const actions = [];
        const apply = (item, nested = false) => {
          if (!item || typeof item !== 'object' || Array.isArray(item) || typeof item.type !== 'string') {
            throw new WorkspaceError(422, 'Choose a valid workspace action.');
          }
          if ((nested && item.type === 'tile.press') || actions.length >= 12) {
            throw new WorkspaceError(422, 'A Launchpad tile can run up to 11 actions and cannot trigger another tile.');
          }
          if (mode === 'live' && fixtureActions.has(item.type) && !(item.type === 'audience.feature' && item.id === null)) {
            throw new WorkspaceError(422, 'Use Rehearsal to run a simulated viewer or destination action.');
          }
          actions.push(item.type);
          const context = {now, claimMessage, id:createId, mode:workspaceMode(mode), externalCommit:externalCommit && !nested, apply:action => apply(action,true)};
          if (!applyShow(next,item,context) && !applyRoom(next,item,context)) {
            throw new WorkspaceError(422, 'That action is unavailable in this workspace.');
          }
        };
        try { apply(command); }
        catch (error) {
          if (error instanceof WorkspaceError) throw error;
          throw new WorkspaceError(422, error.message || 'Check the action settings.');
        }
        next.audit.unshift({id:createId(),at:now,type:actions[0],actions:actions.slice(1)});
        next.audit = next.audit.slice(0,100);
        return value;
      });
      return snapshot(mode);
    },
  };
}
