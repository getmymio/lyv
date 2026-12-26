import {applyStreamWidgets} from './stream-widgets.mjs';

const limits = {plans: 30, cues: 60, boards: 24, tiles: 12, pinned: 8, actions: 6, variants: 6, setups: 30, checks: 12};

export function initialShow(now = Date.now()) {
  const checklist = [
    {id: 'check-open', label: 'Review the opening cue', done: false},
    {id: 'check-board', label: 'Try the show buttons in rehearsal', done: false},
    {id: 'check-destinations', label: 'Check the simulated destinations', done: false},
  ];
  return {
    plans: [
      {id: 'plan-weekly', name: 'Weekly stream', cues: [
        {id: 'cue-weekly-welcome', title: 'Welcome', script: 'Welcome in. Give the room a minute to fill up.', seconds: 25},
        {id: 'cue-weekly-chat', title: 'Chat check-in', script: 'Pick a question from chat and say hello to the new arrivals.', seconds: 60},
        {id: 'cue-weekly-wrap', title: 'Wrap-up', script: 'Recap the highlights and say when we will be back.', seconds: 30},
      ]},
      {id: 'plan-interview', name: 'Guest interview', cues: [
        {id: 'cue-interview-intro', title: 'Guest introduction', script: 'Introduce the guest and share what we will talk about today.', seconds: 45},
        {id: 'cue-interview-questions', title: 'Viewer questions', script: 'Read one selected question before moving to the next.', seconds: 120},
      ]},
    ],
    planId: 'plan-weekly',
    run: null,
    checklist,
    boards: [
      {id: 'board-main', name: 'Stream controls', tiles: [
        {id: 'tile-cue-next', label: 'Next cue', commands: [{type: 'cue.next'}]},
        {id: 'tile-show-timer', label: 'Show timer', commands: [{type: 'widget.toggle', id: 'timer', visible: true}]},
        {id: 'tile-close-poll', label: 'Close poll', commands: [{type: 'poll.close'}]},
        {id: 'tile-clear-message', label: 'Clear featured message', commands: [{type: 'audience.feature', id: null}]},
      ]},
      {id: 'board-interview', name: 'Interview controls', tiles: [
        {id: 'tile-guest-title', label: 'Guest title', commands: [{type: 'widget.toggle', id: 'lowerThird'}]},
        {id: 'tile-interview-advance', label: 'Next question cue', commands: [{type: 'cue.next'}]},
      ]},
    ],
    boardId: 'board-main',
    setupId: 'setup-weekly',
    setups: [
      {id: 'setup-weekly', name: 'Weekly stream', planId: 'plan-weekly', boardId: 'board-main',
        checklist: structuredClone(checklist)},
      {id: 'setup-interview', name: 'Guest interview', planId: 'plan-interview', boardId: 'board-interview',
        checklist: [
          {id: 'check-interview-intro', label: 'Review the guest introduction', done: false},
          {id: 'check-interview-questions', label: 'Prepare a first question for the guest', done: false},
        ]},
    ],
    prior: null,
  };
}

function plainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    && (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null);
}

function entries(value, limit, label, minimum = 0) {
  if (!Array.isArray(value) || value.length < minimum || value.length > limit) {
    throw new Error(minimum
      ? `Add between ${minimum} and ${limit} ${label}.`
      : `Add up to ${limit} ${label}.`);
  }
  return value;
}

function text(value, maximum, label, optional = false) {
  if (optional && value === undefined) return '';
  if (typeof value !== 'string' || value.length > maximum || (!optional && !value.trim())
      || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value)) {
    throw new Error(`Enter ${label} of up to ${maximum} characters.`);
  }
  return value.trim();
}

function identifier(value, label) {
  if (typeof value !== 'string' || !/^[a-zA-Z0-9_-]{1,80}$/.test(value)) {
    throw new Error(`Choose a valid ${label}.`);
  }
  return value;
}

function find(rows, id, label) {
  identifier(id, label);
  const row = rows.find(item => item.id === id);
  if (!row) throw new Error(`That ${label} could not be found.`);
  return row;
}

function unique(rows, label) {
  if (new Set(rows.map(row => row.id)).size !== rows.length) {
    throw new Error(`Each ${label} needs its own ID.`);
  }
  return rows;
}

function seconds(value) {
  if (value === undefined || value === null) return null;
  if (!Number.isInteger(value) || value < 1 || value > 14400) {
    throw new Error('Enter a cue duration from 1 to 14400 seconds.');
  }
  return value;
}

function cues(value, context) {
  return unique(entries(value, limits.cues, 'cues', 1).map(cue => {
    if (!plainObject(cue)) throw new Error('Enter a title and optional script for each cue.');
    return {
      id: identifier(cue.id ?? context.id(), 'cue'),
      title: text(cue.title, 100, 'a cue title'),
      script: text(cue.script, 5000, 'a cue script', true),
      ...(cue.notes == null ? {} : {notes:text(cue.notes,2400,'cue notes',true)}),
      ...(cue.scene == null || cue.scene === '' ? {} : {scene:text(cue.scene,256,'an OBS scene name')}),
      seconds: seconds(cue.seconds),
    };
  }), 'cue');
}

function optionalBool(value, label) {
  if (value !== undefined && typeof value !== 'boolean') {
    throw new Error(`Choose on or off for ${label}.`);
  }
  return value;
}

function fromOptions(value, options, label) {
  if (!options.includes(value)) throw new Error(`Choose a valid ${label}.`);
  return value;
}

export function integrationAction(value) {
  if (!plainObject(value) || value.type !== 'integration.run') return null;
  const {target,operation} = value;
  const action = {type:'integration.run',target,operation};
  if (target === 'yap') {
    fromOptions(operation,['pause','resume','mute','unmute'],'Yap alert action');
    return action;
  }
  if (target === 'obs') {
    fromOptions(operation,['scene','studio.preview','studio.take','record.start','record.stop','record.pause','record.resume',
      'replay.save','audio.mute','audio.unmute','audio.toggle','source.show','source.hide','source.toggle',
      'media.play','media.pause','media.restart','media.stop'],'OBS action');
    if (operation === 'scene' || /^(studio|source)\./.test(operation)) action.scene = text(value.scene,256,'an OBS scene name');
    if (/^(audio|media|source)\./.test(operation)) action.source = text(value.source,256,'an OBS input or source name');
    return action;
  }
  if (target === 'guest') {
    fromOptions(operation,['stage','mute'],'Guest Room action');
    action.id = identifier(value.id,'guest source');
    const state = operation === 'stage' ? 'onAir' : 'muted';
    action[state] = optionalBool(value[state],state) ?? true;
    return action;
  }
  if (target === 'restream' && operation === 'route') {
    action.destinationId = text(value.destinationId,200,'a Restream destination ID');
    if (typeof value.enabled !== 'boolean') throw new Error('Choose Enable or Disable for the destination.');
    action.enabled = value.enabled;
    return action;
  }
  if (target === 'twitch' || target === 'youtube') {
    fromOptions(operation,['poll','poll.close'],'live poll action');
    if (operation === 'poll') {
      action.question = text(value.question,120,'a poll question');
      action.options = entries(value.options,5,'poll options',2).map(option => text(option,60,'a poll option'));
      if (new Set(action.options.map(option => option.normalize('NFKC').toLowerCase())).size !== action.options.length) {
        throw new Error('Use a different label for each poll option.');
      }
      if (value.duration !== undefined) {
        if (!Number.isInteger(value.duration) || value.duration < 15 || value.duration > 1800) throw new Error('Set a poll duration from 15 to 1,800 seconds.');
        action.duration = value.duration;
      }
    }
    return action;
  }
  throw new Error('Choose a supported live integration action.');
}

function tileAction(value) {
  if (!plainObject(value)) throw new Error('Choose a supported Launchpad action.');
  const type = value.type;
  switch (type) {
    case 'integration.run':
      return integrationAction(value);
    case 'audience.feature':
      return {type, id: value.id === null ? null : identifier(value.id, 'viewer message')};
    case 'widget.toggle': {
      const id = fromOptions(value.id, ['lowerThird', 'timer', 'goal','sponsor','clock'], 'on-air widget');
      const visible = optionalBool(value.visible, 'widget visibility');
      return visible === undefined ? {type, id} : {type, id, visible};
    }
    case 'timer.control':
      return {type, operation: fromOptions(value.operation, ['start', 'pause', 'reset'], 'timer action')};
    case 'goal.adjust':
      if (!Number.isSafeInteger(value.delta) || Math.abs(value.delta) > 10000 || value.delta === 0) {
        throw new Error('Enter a launch button goal adjustment from -10000 to 10000, excluding zero.');
      }
      return {type, delta: value.delta};
    case 'counter.adjust': {
      const operation=fromOptions(value.operation,['add','set','reset'],'counter action');
      const amount=operation==='reset'?0:value.amount;
      if (!Number.isInteger(amount) || Math.abs(amount)>999999999) throw new Error('Enter a counter value from -999999999 to 999999999.');
      return {type,id:identifier(value.id,'counter'),operation,amount};
    }
    case 'destination.set':
      return {type, id: identifier(value.id, 'destination'),
        status: fromOptions(value.status, ['ready', 'offline', 'reconnecting'], 'destination status')};
    case 'cue.start':
      return value.planId === undefined ? {type} : {type, planId: identifier(value.planId, 'cue plan')};
    case 'checklist.toggle': {
      const id = identifier(value.id, 'rehearsal item');
      const done = optionalBool(value.done, 'rehearsal check');
      return done === undefined ? {type, id} : {type, id, done};
    }
    case 'cue.next':
    case 'cue.previous':
    case 'cue.end':
    case 'cue.reset':
    case 'poll.close':
    case 'checklist.reset':
    case 'graphic.take':
    case 'graphic.clear':
    case 'quiz.reveal':
    case 'quiz.next':
      return {type};
    default:
      throw new Error('That action cannot be assigned to a Launchpad button.');
  }
}

function lane(value, label) {
  const list = entries(value,limits.actions,label,1).map(tileAction);
  if (list.length > 1 && list.some(action => action.type === 'integration.run')) {
    throw new Error('A live integration must be the only action on its press, hold, or cycle option.');
  }
  return list;
}

function buttonChoices(button) {
  return [{label:button.primaryLabel,commands:button.commands},
    {label:button.alternateLabel,commands:button.alternateCommands},...(button.variants ?? [])];
}

function nextIndex(button) {
  const next = button.next === 'alternate' ? 1 : button.next ?? 0;
  return Number.isInteger(next) && next >= 0 && next < buttonChoices(button).length ? next : 0;
}

function tiles(value, context, previous = []) {
  return unique(entries(value, limits.tiles, 'buttons on a board').map(tile => {
    if (!plainObject(tile)) throw new Error('Enter a button label and choose its actions.');
    const row = {
      id: identifier(tile.id ?? context.id(), 'button'),
      label: text(tile.label, 60, 'a button label'),
      commands: lane(tile.commands, 'actions per button'),
    };
    const behavior = fromOptions(tile.behavior ?? 'press', ['press','hold','toggle','momentary'], 'button behavior');
    const pinned = optionalBool(tile.pinned, 'pinning this button');
    const shortcut = text(tile.shortcut, 1, 'a one-key shortcut', true).toLowerCase();
    if (shortcut && !/^[a-z0-9]$/u.test(shortcut)) throw new Error('Use one letter or number for a button shortcut.');
    if (shortcut) row.shortcut = shortcut;
    if (pinned) row.pinned = true;
    if (behavior !== 'press') {
      row.behavior = behavior;
      row.alternateCommands = lane(tile.alternateCommands, 'alternate actions per button');
      if (behavior === 'momentary' && [row.commands,row.alternateCommands].some(list => list.some(action => action.type === 'integration.run'))) {
        throw new Error('Momentary buttons use local controls. Choose a regular press, hold, or cycle for a live integration.');
      }
      if (behavior === 'toggle') {
        row.primaryLabel = text(tile.primaryLabel,30,'a first option label',true);
        row.alternateLabel = text(tile.alternateLabel,30,'a second option label',true);
        if (tile.variants !== undefined) row.variants = entries(tile.variants,limits.variants - 2,'additional cycle options').map(option => {
          if (!plainObject(option)) throw new Error('Choose actions for each cycle option.');
          return {label:text(option.label,30,'an option label',true),commands:lane(option.commands,'actions per cycle option')};
        });
        const prior = previous.find(old => old.id === row.id);
        if (prior?.behavior === 'toggle' && nextIndex(prior) &&
            JSON.stringify(buttonChoices(prior).map(option => option.commands)) === JSON.stringify(buttonChoices(row).map(option => option.commands))) {
          row.next = prior.next;
        }
      }
    }
    return row;
  }), 'button');
}

function validateBoards(boards) {
  const pinned = boards.flatMap(board => board.tiles.filter(tile => tile.pinned));
  if (pinned.length > limits.pinned) throw new Error(`Pin up to ${limits.pinned} buttons across the workspace.`);
  for (const board of boards) {
    const visible = [...pinned,...board.tiles.filter(tile => !tile.pinned)];
    if (visible.length > limits.tiles) throw new Error(`“${board.name}” has more than ${limits.tiles} buttons including pinned ones.`);
    const keys = visible.map(tile => tile.shortcut).filter(Boolean);
    if (new Set(keys).size !== keys.length) throw new Error(`Use each shortcut once on “${board.name}”, including pinned buttons.`);
  }
}

function checks(value, context) {
  return unique(entries(value, limits.checks, 'rehearsal items').map(item => {
    if (!plainObject(item)) throw new Error('Enter a label for each rehearsal item.');
    return {id: identifier(item.id ?? context.id(), 'rehearsal item'),
      label: text(item.label, 120, 'a rehearsal label'), done: optionalBool(item.done, 'rehearsal check') ?? false};
  }), 'rehearsal item');
}

function saveEntry(rows, row, limit, label) {
  const index = rows.findIndex(item => item.id === row.id);
  if (index === -1) {
    if (rows.length >= limit) throw new Error(`This workspace already has the maximum number of ${label}.`);
    rows.push(row);
  } else {
    rows[index] = row;
  }
}

function idle(show) {
  if (show.run) throw new Error('End the cue run before changing show setups.');
}

function selectedSetup(show) {
  return show.setups.find(setup => setup.id === show.setupId);
}

function saveChecklist(show, items) {
  show.checklist = items;
  const setup = selectedSetup(show);
  if (setup) setup.checklist = structuredClone(items);
}

function snapshot(show) {
  return {setupId: show.setupId, planId: show.planId, boardId: show.boardId, checklist: structuredClone(show.checklist)};
}

function selectSetup(show, target) {
  const from = snapshot(show);
  if (JSON.stringify(from) === JSON.stringify(target)) return;
  show.setupId = target.setupId;
  show.planId = target.planId;
  show.boardId = target.boardId;
  show.checklist = structuredClone(target.checklist);
  show.prior = from;
}

function removeResource(show, rows, row, key, label) {
  if (show.setups.some(setup => setup[key] === row.id)) {
    throw new Error(`Choose another ${label} in each saved setup before removing this one.`);
  }
  if (show.prior?.[key] === row.id) throw new Error(`Switch to another setup before removing the previous ${label}.`);
  if (rows.length <= 1) throw new Error(`Keep at least one ${label} in this workspace.`);
  const updated = rows.filter(entry => entry.id !== row.id);
  if (show[key] === row.id) show[key] = updated[0].id;
  return updated;
}

export function resolveTileAction(model, command) {
  const board = find(model.show.boards, command.boardId ?? model.show.boardId, 'Launchpad board');
  const button = find(board.tiles, command.tileId, 'Launchpad button');
  const gesture = command.gesture ?? 'tap';
  const behavior = button.behavior ?? 'press';
  const allowed = behavior === 'momentary' ? ['down','up'] : behavior === 'hold' ? ['tap','hold'] : ['tap'];
  if (!allowed.includes(gesture)) throw new Error('Choose a gesture this button supports.');
  const index = behavior === 'toggle' ? nextIndex(button) : 0;
  const selected = behavior === 'toggle' ? buttonChoices(button)[index].commands :
    ['hold','up'].includes(gesture) ? button.alternateCommands : button.commands;
  const actions = lane(selected,'actions per button');
  return {board,button,actions,integration:actions[0].type === 'integration.run' ? actions[0] : null,
    next:behavior === 'toggle' ? (index + 1) % buttonChoices(button).length : null};
}

function advanceTile(button, next) {
  if (next === null) return;
  if (!next) delete button.next;
  else button.next = next === 1 ? 'alternate' : next;
}

function press(model, selection, context) {
  const {button,actions,integration,next} = selection;
  if (integration) throw new Error('Use a live operator session to run this integration.');
  const backup = structuredClone(model);
  try {
    for (const action of actions) {
      if (context.apply(action) === false) throw new Error('This Launchpad action is unavailable.');
    }
    advanceTile(button,next);
  } catch (error) {
    for (const key of Object.keys(model)) {
      if (!Object.hasOwn(backup, key)) delete model[key];
    }
    Object.assign(model, backup);
    throw error;
  }
}

export function applyShow(model, command, context) {
  if (!plainObject(command)) return false;
  const show = model.show;
  switch (command.type) {
    case 'mymio.import': {
      // Validate the entire batch inside the existing workspace transaction. Saved actions never run here.
      const boards=entries(command.boards,limits.boards,'Launchpad boards');
      const plans=entries(command.plans,limits.plans,'cue plans');
      const counters=entries(command.counters,40,'counters');
      if(!boards.length&&!plans.length&&!counters.length)throw new Error('Select at least one Mymio item.');
      const {boardId,planId}=show;
      if(counters.length)applyStreamWidgets(model.room,{type:'counter.import',counters},context);
      for(const [items,collection,type] of [[boards,show.boards,'board.create'],[plans,show.plans,'plan.create']]){
        for(const item of items){
          const name=text(item?.name,type==='board.create'?80:100,'an imported name');
          if(collection.some(row=>row.name.toLowerCase()===name.toLowerCase()))throw new Error('An item named '+name+' already exists.');
          if(type==='board.create' && (!Array.isArray(item.tiles)||item.tiles.some(t=>t?.shortcut||t?.pinned)))
            throw new Error('Import boards without shortcuts or pins, then review the buttons.');
          applyShow(model,{type,name,tiles:item.tiles,cues:item.cues},context);
        }
      }
      show.boardId=boardId;
      show.planId=planId;
      return true;
    }
    case 'plan.create':
    case 'plan.save': {
      const existing = command.type === 'plan.save' && command.planId !== undefined
        ? find(show.plans, command.planId, 'cue plan') : null;
      if (existing && show.run?.planId === existing.id) {
        throw new Error('End the cue run before editing its plan.');
      }
      const rawCues = command.type === 'plan.create' && command.cues === undefined
        ? [{title: 'Opening'}] : command.cues;
      const plan = {id: existing?.id ?? context.id(), name: text(command.name, 100, 'a plan name'),
        cues: cues(rawCues, context)};
      saveEntry(show.plans, plan, limits.plans, 'cue plans');
      if (!existing && !show.run) show.planId = plan.id;
      return true;
    }
    case 'plan.select': {
      const plan = find(show.plans, command.planId, 'cue plan');
      if (show.run && show.run.planId !== plan.id) throw new Error('End the cue run before selecting another plan.');
      show.planId = plan.id;
      return true;
    }
    case 'plan.delete': {
      const plan = find(show.plans, command.planId, 'cue plan');
      if (show.run?.planId === plan.id) throw new Error('End the cue run before removing its plan.');
      show.plans = removeResource(show, show.plans, plan, 'planId', 'cue plan');
      return true;
    }
    case 'cue.start': {
      if (show.run) throw new Error('End the current cue run before starting another.');
      const plan = find(show.plans, command.planId ?? show.planId, 'cue plan');
      show.planId = plan.id;
      show.run = {planId: plan.id, index: 0, enteredAt: context.now};
      return true;
    }
    case 'cue.next':
    case 'cue.previous':
    case 'cue.reset':
    case 'cue.end': {
      if (!show.run) throw new Error('Start a cue plan first.');
      if (command.type === 'cue.end') {
        show.run = null;
        return true;
      }
      const count = find(show.plans, show.run.planId, 'cue plan').cues.length;
      const index = show.run.index + (command.type === 'cue.next' ? 1 : command.type === 'cue.previous' ? -1 : 0);
      if (index < 0 || index >= count) {
        throw new Error(index < 0 ? 'This is the first cue.' : 'This is the last cue. End the run when ready.');
      }
      show.run = {...show.run, index, enteredAt: context.now};
      return true;
    }
    case 'checklist.toggle': {
      const item = find(show.checklist, command.id, 'rehearsal item');
      const done = optionalBool(command.done, 'rehearsal check') ?? !item.done;
      saveChecklist(show, show.checklist.map(row => row.id === item.id ? {...row, done} : row));
      return true;
    }
    case 'checklist.reset':
      saveChecklist(show, show.checklist.map(row => ({...row, done: false})));
      return true;
    case 'board.create':
    case 'board.save': {
      const existing = command.type === 'board.save' && command.boardId !== undefined
        ? find(show.boards, command.boardId, 'Launchpad board') : null;
      const rawTiles = command.type === 'board.create' && command.tiles === undefined ? [] : command.tiles;
      const board = {id: existing?.id ?? context.id(), name: text(command.name, 80, 'a board name'),
        tiles: tiles(rawTiles, context, existing?.tiles)};
      const boards = show.boards.slice();
      saveEntry(boards, board, limits.boards, 'Launchpad boards');
      validateBoards(boards);
      show.boards = boards;
      if (!existing) show.boardId = board.id;
      return true;
    }
    case 'board.select':
      show.boardId = find(show.boards, command.boardId, 'Launchpad board').id;
      return true;
    case 'board.delete': {
      const board = find(show.boards, command.boardId, 'Launchpad board');
      show.boards = removeResource(show, show.boards, board, 'boardId', 'Launchpad board');
      return true;
    }
    case 'tile.press': {
      press(model,resolveTileAction(model,command),context);
      return true;
    }
    case 'tile.commit-external': {
      if (context.externalCommit !== true) throw new Error('Only Lyv! may record an integration result.');
      const selection = resolveTileAction(model,command);
      if (!selection.integration || JSON.stringify(selection.integration) !== JSON.stringify(integrationAction(command.action))) {
        throw new Error('The integration button changed before its result could be saved.');
      }
      advanceTile(selection.button,selection.next);
      return true;
    }
    case 'setup.save': {
      idle(show);
      const existing = command.setupId === undefined ? null : find(show.setups, command.setupId, 'show setup');
      const setup = {id: existing?.id ?? context.id(), name: text(command.name, 80, 'a setup name'),
        planId: find(show.plans, command.planId, 'cue plan').id,
        boardId: find(show.boards, command.boardId, 'Launchpad board').id,
        checklist: command.checklist === undefined
          ? structuredClone(existing?.checklist ?? show.checklist.map(item => ({...item, done: false})))
          : checks(command.checklist, context)};
      saveEntry(show.setups, setup, limits.setups, 'show setups');
      if (setup.id === show.setupId) show.checklist = structuredClone(setup.checklist);
      return true;
    }
    case 'setup.apply': {
      idle(show);
      const {id, planId, boardId, checklist} = find(show.setups, command.setupId, 'show setup');
      selectSetup(show, {setupId: id, planId, boardId, checklist});
      return true;
    }
    case 'setup.delete': {
      idle(show);
      const setup = find(show.setups, command.setupId, 'show setup');
      if (show.setupId === setup.id) throw new Error('Apply another setup before deleting this one.');
      if (model.room?.schedule?.some(event => event.setupId === setup.id && event.status !== 'done')) {
        throw new Error('Choose another setup for its scheduled sessions before deleting this one.');
      }
      show.setups = show.setups.filter(item => item.id !== setup.id);
      if (show.prior?.setupId === setup.id) show.prior = null;
      return true;
    }
    case 'setup.restore':
      idle(show);
      if (!show.prior) throw new Error('Apply a different setup first.');
      selectSetup(show, show.prior);
      return true;
    default:
      return false;
  }
}
