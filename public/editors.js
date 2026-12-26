import {html, localInput, selectOptions, title} from './ui.js';

const actionChoices = [
  ['Next cue', {type:'cue.next'}], ['Previous cue', {type:'cue.previous'}],
  ['Start cue run', {type:'cue.start'}], ['End cue run', {type:'cue.end'}],
  ['Reset cue timer', {type:'cue.reset'}], ['Start countdown', {type:'timer.control',operation:'start'}],
  ['Pause countdown', {type:'timer.control',operation:'pause'}], ['Reset countdown', {type:'timer.control',operation:'reset'}],
  ['Show lower third', {type:'widget.toggle',id:'lowerThird',visible:true}],
  ['Hide lower third', {type:'widget.toggle',id:'lowerThird',visible:false}],
  ['Show countdown', {type:'widget.toggle',id:'timer',visible:true}],
  ['Hide countdown', {type:'widget.toggle',id:'timer',visible:false}],
  ['Show goal', {type:'widget.toggle',id:'goal',visible:true}],
  ['Hide goal', {type:'widget.toggle',id:'goal',visible:false}],
  ['Show sponsor', {type:'widget.toggle',id:'sponsor',visible:true}],
  ['Hide sponsor', {type:'widget.toggle',id:'sponsor',visible:false}],
  ['Show clock', {type:'widget.toggle',id:'clock',visible:true}],
  ['Hide clock', {type:'widget.toggle',id:'clock',visible:false}],
  ['Add 1 to goal', {type:'goal.adjust',delta:1}], ['Add 5 to goal', {type:'goal.adjust',delta:5}],
  ['Take staged graphic live', {type:'graphic.take'}], ['Clear live graphic', {type:'graphic.clear'}],
  ['Reveal quiz answer', {type:'quiz.reveal'}], ['Next quiz question', {type:'quiz.next'}],
  ['Close rehearsal poll', {type:'poll.close'}], ['Clear rehearsal featured message', {type:'audience.feature',id:null}],
  ['Reset checklist', {type:'checklist.reset'}],
];

const external = (target,operation,params = {}) => ({type:'integration.run',target,operation,...params});
const liveChoices = [
  ['Pause Yap alerts',external('yap','pause')],['Resume Yap alerts',external('yap','resume')],
  ['Mute Yap alerts',external('yap','mute')],['Unmute Yap alerts',external('yap','unmute')],
  ['Switch OBS scene',external('obs','scene')],
  ['Preview OBS scene',external('obs','studio.preview')],['Take expected OBS preview live',external('obs','studio.take')],
  ['Mute OBS input',external('obs','audio.mute')],['Unmute OBS input',external('obs','audio.unmute')],
  ['Toggle OBS input mute',external('obs','audio.toggle')],
  ['Show OBS source',external('obs','source.show')],['Hide OBS source',external('obs','source.hide')],
  ['Toggle OBS source',external('obs','source.toggle')],
  ['Play OBS media',external('obs','media.play')],['Pause OBS media',external('obs','media.pause')],
  ['Restart OBS media',external('obs','media.restart')],['Stop OBS media',external('obs','media.stop')],
  ['Save OBS replay',external('obs','replay.save')],
  ['Start OBS recording',external('obs','record.start')],['Stop OBS recording',external('obs','record.stop')],
  ['Pause OBS recording',external('obs','record.pause')],['Resume OBS recording',external('obs','record.resume')],
  ['Take guest live',external('guest','stage',{onAir:true})],['Take guest off air',external('guest','stage',{onAir:false})],
  ['Mute guest in OBS',external('guest','mute',{muted:true})],['Unmute guest in OBS',external('guest','mute',{muted:false})],
  ['Start Twitch poll',external('twitch','poll')],['End Twitch poll',external('twitch','poll.close')],
  ['Start YouTube poll',external('youtube','poll')],['End YouTube poll',external('youtube','poll.close')],
  ['Enable Restream destination',external('restream','route',{enabled:true})],
  ['Disable Restream destination',external('restream','route',{enabled:false})],
].map(([label,action]) => [`Live · ${label}`,action]);

const actionKey = command => command.type === 'integration.run'
  ? JSON.stringify([command.type,command.target,command.operation,command.onAir,command.muted,command.enabled])
  : command.type === 'counter.adjust' ? JSON.stringify([command.type,command.id,command.operation])
  : JSON.stringify(Object.entries(command).sort(([first],[second]) => first.localeCompare(second)));

const formValue = form => Object.fromEntries(new FormData(form));
const getActions = board => board.tiles.flatMap(tile => [...tile.commands,...(tile.alternateCommands ?? []),
  ...(tile.variants ?? []).flatMap(variant => variant.commands)]);

function integrationFields(item,prefix) {
  if (item.type==='counter.adjust' && item.operation!=='reset') return `<label>${item.operation==='add'?'Amount to add or subtract':'New value'}
    <input name="${prefix}-amount" type="number" min="-999999999" max="999999999" step="1" value="${html(item.amount)}" required></label>`;
  if (item.type !== 'integration.run') return '';
  const input = (key,label,list = '',maximum = 200) => `<label>${label}<input name="${prefix}-${key}" value="${html(item[key] ?? '')}"
    ${list ? `list="${list}"` : ''} maxlength="${maximum}" required></label>`;
  let fields = '';
  if (item.target === 'obs') {
    if (item.operation==='scene' || /^(studio|source)\./.test(item.operation))
      fields += input('scene',item.operation==='studio.take'?'Required preview scene':'OBS scene','pad-obs-scenes',256);
    if (item.operation.startsWith('source.')) fields += input('source','Source in that scene','pad-obs-sources',256);
    if (/^(audio|media)\./.test(item.operation)) fields += input('source','OBS input','pad-obs-inputs',256);
  }
  if (item.target === 'guest') fields = input('id','Guest Room source','pad-guest-sources',80);
  if (item.target === 'restream') fields = input('destinationId','Restream destination','pad-restream-destinations');
  if (item.operation === 'poll') fields = `${input('question','Question','',120)}
    <label>Options, one per line<textarea name="${prefix}-options" rows="3" required>${html((item.options ?? []).join('\n'))}</textarea></label>
    ${item.target === 'twitch' ? `<label>Poll length in seconds<input type="number" name="${prefix}-duration" min="15" max="1800" value="${item.duration ?? 120}"></label>` : ''}`;
  return `<div class="pad-integration-fields"><p class="muted">Desktop • Live mode only • Runs one integration action</p>${fields}</div>`;
}

function tileActions(options, items, index, lane, label) {
  const actionLabel = label === 'Button actions' ? 'Action' : label.replace(/ actions$/u,' action');
  return `<fieldset class="pad-action-block"><legend>${label}</legend>${items.map((command,step) => `<div class="field-row">
    <label>Action ${step + 1}<select aria-label="${actionLabel} ${step + 1}" name="tile-${lane}-${index}-${step}" data-action-choice>
      ${actionOptions(options,command)}</select></label>
      ${items.length > 1 ? `<div class="inline"><button type="button" class="quiet small" data-edit-operation="remove-action"
        data-lane="${lane}" data-row="${index}" data-step="${step}">Remove action</button></div>` : ''}
    </div>${integrationFields(command,`tile-${lane}-${index}-${step}`)}`).join('')}
    ${items.length < 6 ? `<div><button class="small" type="button" data-edit-operation="add-action" data-lane="${lane}" data-row="${index}">Add action</button></div>` : ''}
    </fieldset>`;
}

function tileMarkup(tile,index,model) {
  const behavior = tile.behavior ?? 'press';
  const settingsOpen = behavior !== 'press' || tile.shortcut || tile.pinned;
  const primary = behavior === 'hold' ? 'Tap actions' : behavior === 'toggle' ? 'First option actions' : behavior === 'momentary' ? 'Press actions' : 'Button actions';
  const alternate = behavior === 'hold' ? 'Hold actions' : behavior === 'momentary' ? 'Release actions' : 'Second option actions';
  const variants = tile.variants ?? [];
  return `<section class="editor-row">
    <div class="list-row"><strong>Button ${index + 1}</strong>${rowButtons(index,model.tiles.length)}</div>
    <label>Label<input name="tile-label-${index}" maxlength="60" required value="${html(tile.label)}"></label>
    <details${settingsOpen ? ' open' : ''}><summary>Behavior and shortcut</summary>
      <div class="field-row">
        <label>Behavior<select aria-label="Behavior for button ${index+1}" name="tile-behavior-${index}" data-tile-behavior>
          ${[['press','Regular press'],['hold','Tap and hold'],['toggle','Cycle through options'],['momentary','Momentary press and release']].map(([value,label]) =>
            `<option value="${value}"${value === behavior ? ' selected' : ''}>${label}</option>`).join('')}</select></label>
        <label>Shortcut key<input name="tile-shortcut-${index}" maxlength="1" pattern="[A-Za-z0-9]"
          placeholder="Optional letter or number" value="${html(tile.shortcut)}"></label>
      </div>
      <label class="check"><input type="checkbox" name="tile-pinned-${index}"${tile.pinned ? ' checked' : ''}>Pin to every board</label>
      ${behavior === 'toggle' ? `<div class="field-row">
        <label>First option label<input name="tile-primary-label-${index}" maxlength="30" value="${html(tile.primaryLabel)}"></label>
        <label>Second option label<input name="tile-alternate-label-${index}" maxlength="30" value="${html(tile.alternateLabel)}"></label>
      </div>` : ''}
    </details>
    ${tileActions(model.options,tile.commands,index,'commands',primary)}
    ${behavior === 'press' ? '' : tileActions(model.options,tile.alternateCommands,index,'alternateCommands',alternate)}
    ${behavior === 'toggle' ? variants.map((item,variant) => `<div class="pad-variant"><div class="field-row">
      <label>Option ${variant + 3} label<input name="tile-variant-label-${index}-${variant}" maxlength="30" value="${html(item.label ?? '')}"></label>
      <button type="button" class="small quiet" data-edit-operation="remove-option" data-row="${index}" data-variant="${variant}">Remove option ${variant + 3}</button></div>
      ${tileActions(model.options,item.commands,index,`variant-${variant}`,`Option ${variant + 3} actions`)}</div>`).join('') +
      (variants.length < 4 ? `<button type="button" class="small" data-edit-operation="add-option" data-row="${index}">Add cycle option</button>` : '') : ''}
  </section>`;
}

function rowsMarkup(type, model) {
  return type === 'plan' ? model.cues.map((cue,index) => `<section class="editor-row">
    <div class="list-row"><strong>Cue ${index + 1}</strong>${rowButtons(index,model.cues.length)}</div>
    <div class="field-row">
      <label>Title<input name="cue-title-${index}" maxlength="100" required value="${html(cue.title)}"></label>
      <label>Timer in seconds, optional<input name="cue-time-${index}" type="number" min="1" max="14400" value="${html(cue.seconds || '')}"></label>
    </div>
    <label>Script<textarea name="cue-script-${index}" rows="3" maxlength="5000">${html(cue.script ?? '')}</textarea></label>
    <label>Operator notes<textarea name="cue-notes-${index}" rows="2" maxlength="2400">${html(cue.notes ?? '')}</textarea></label>
    <label>OBS scene reminder (manual switch)<input name="cue-scene-${index}" maxlength="256" value="${html(cue.scene ?? '')}"></label>
  </section>`).join('') : model.tiles.map((tile,index) => tileMarkup(tile,index,model)).join('');
}

function rowButtons(index, length) {
  return `<div class="row-actions">
    <button type="button" class="small quiet" data-edit-operation="up" data-row="${index}"${index ? '' : ' disabled'}>Move up</button>
    <button type="button" class="small quiet" data-edit-operation="down" data-row="${index}"${index + 1 < length ? '' : ' disabled'}>Move down</button>
    <button type="button" class="small danger" data-edit-operation="remove" data-row="${index}">Remove</button></div>`;
}

function actionOptions(options, current) {
  return options.map(([label,command],index) => `<option value="${index}"${actionKey(current) === actionKey(command) ? ' selected' : ''}>${html(label)}</option>`).join('');
}

function choicesFor({show,room,mode},board) {
  const choices = mode === 'live'
    ? actionChoices.filter(([,action]) => action.type !== 'poll.close').map(([label,action]) =>
      [action.type === 'audience.feature' ? 'Clear featured chat' : label,action])
    : [...actionChoices];
  for (const check of show.checklist) choices.push([`Toggle check · ${check.label}`,{type:'checklist.toggle',id:check.id}]);
  for (const counter of room.counters ?? []) {
    for (const [operation,label] of [['add','Adjust'],['set','Set'],['reset','Reset']])
      choices.push([`${label} counter · ${counter.name}`,{type:'counter.adjust',id:counter.id,operation,amount:operation==='add'?1:0}]);
  }
  if (mode === 'live') choices.push(...liveChoices);
  else for (const destination of room.destinations) {
    for (const status of ['ready','offline','reconnecting']) choices.push([`Rehearsal · ${destination.name} ${status}`,{type:'destination.set',id:destination.id,status}]);
  }
  for (const used of getActions(board)) {
    if (!choices.some(([,action]) => actionKey(action) === actionKey(used))) choices.push([title(used.type.replaceAll('.',' ')),used]);
  }
  return choices;
}

function fillIntegrationLists(dialog) {
  const json = url => fetch(url,{cache:'no-store'}).then(response => response.ok ? response.json() : null);
  const fill = (id,entries) => {
    const list = dialog.querySelector('#'+id);
    if (list) list.replaceChildren(...entries.map(({id,name}) => new Option(name,id)));
  };
  void json('/api/obs').then(data => {
    const names = list => [...new Set(list)].map(name=>({id:name,name}));
    fill('pad-obs-scenes',names(data?.scenes ?? []));
    const inputs = (data?.inputs ?? []).map(input=>input.name);
    fill('pad-obs-inputs',names(inputs));
    fill('pad-obs-sources',names([...(data?.items ?? []).map(item=>item.name),...inputs]));
  }).catch(() => {});
  void json('/api/media').then(data => fill('pad-guest-sources',data?.slots ?? [])).catch(() => {});
  void json('/api/live').then(data => fill('pad-restream-destinations',data?.providers.find(item => item.key === 'restream')?.destinations ?? [])).catch(() => {});
}

function readIntegration(values,prefix,current,selected) {
  if (selected.type==='counter.adjust') {
    if (selected.operation==='reset' || actionKey(selected)!==actionKey(current)) return selected;
    return {...selected,amount:Number(values[prefix+'-amount'] ?? current.amount)};
  }
  if (selected.type !== 'integration.run') return selected;
  const item = {...selected,...(actionKey(selected) === actionKey(current) ? current : {})};
  const value = key => values[`${prefix}-${key}`];
  for (const key of ['scene','source','id','destinationId','question']) if (value(key) !== undefined) item[key] = value(key);
  if (value('options') !== undefined) item.options = value('options').split(/\r?\n/u).map(option => option.trim()).filter(Boolean);
  if (value('duration') !== undefined) item.duration = Number(value('duration')) || undefined;
  return item;
}

function readRows(form, type, model) {
  const values = formValue(form);
  if (type === 'plan') {
    model.cues = model.cues.map((cue,index) => ({...cue,
      title:values['cue-title-'+index],
      script:values['cue-script-'+index],
      notes:values['cue-notes-'+index],
      scene:values['cue-scene-'+index],
      seconds: Number(values['cue-time-'+index]) || null,
    }));
  } else {
    model.tiles = model.tiles.map((tile,index) => {
      const lane = (name,actions = tile[name] ?? []) => actions.map((action,step) => {
        const prefix = `tile-${name}-${index}-${step}`;
        const choice = values[prefix];
        return choice === undefined ? action : readIntegration(values,prefix,action,model.options[Number(choice)][1]);
      });
      const behavior = values['tile-behavior-'+index];
      const alternate = lane('alternateCommands');
      const updated = {...tile,behavior, label:values['tile-label-'+index], shortcut:values['tile-shortcut-'+index],
        pinned:values['tile-pinned-'+index] === 'on',commands:lane('commands')};
      if (behavior !== 'press') updated.alternateCommands = alternate.length ? alternate : [{type:'cue.previous'}];
      if (behavior === 'toggle') {
        updated.primaryLabel = values['tile-primary-label-'+index] ?? tile.primaryLabel ?? '';
        updated.alternateLabel = values['tile-alternate-label-'+index] ?? tile.alternateLabel ?? '';
        updated.variants = (tile.variants ?? []).map((variant,option) => ({
          label:values[`tile-variant-label-${index}-${option}`] ?? variant.label,commands:lane(`variant-${option}`,variant.commands),
        }));
      }
      return updated;
    });
  }
}

function formHeader(kind, label, editing) {
  return `<div class="panel-heading"><h2 id="editor-title">${editing ? 'Edit' : 'New'} ${label}</h2>
    <button class="quiet small" type="button" data-edit-operation="cancel">Close</button></div>
    <p id="editor-feedback" class="feedback" data-error="true" role="alert" hidden></p><form data-editor-kind="${kind}">`;
}

function footer(cancel = '') {
  return `<div class="actions"><button type="submit" class="primary">Save</button>${cancel}</div></form>`;
}

const deleteButton = label => `<button type="button" class="small danger" data-edit-operation="delete">${label}</button>`;

export function openEditor(dialog, {show,room,mode}, kind, id, send) {
  const current = kind === 'plan' ? show.plans.find(item => item.id === id) :
    kind === 'board' ? show.boards.find(item => item.id === id) :
    kind === 'setup' ? show.setups.find(item => item.id === id) :
    room.schedule.find(item => item.id === id);
  const model = structuredClone(current ?? (kind === 'plan' ? {name:'',cues:[{title:'',script:'',seconds:0}]} :
    kind === 'board' ? {name:'',tiles:[]} : {}));
  if (kind === 'board') model.options = choicesFor({show,room,mode},model);
  const reorderable = kind === 'plan' || kind === 'board';
  if (reorderable) {
    const label = kind === 'plan' ? 'cue plan' : 'Launchpad board';
    dialog.innerHTML = formHeader(kind,label,current) +
      `<label>Name<input name="name" maxlength="${kind==='plan'?100:80}" required value="${html(model.name)}"></label>
      <div class="editor-rows" id="editor-rows">${rowsMarkup(kind,model)}</div>
      ${kind === 'board' ? '<datalist id="pad-obs-scenes"></datalist><datalist id="pad-obs-inputs"></datalist><datalist id="pad-obs-sources"></datalist><datalist id="pad-guest-sources"></datalist><datalist id="pad-restream-destinations"></datalist>' : ''}
      <div><button type="button" class="small" data-edit-operation="add">Add ${kind === 'plan' ? 'cue' : 'button'}</button></div>` +
      footer(current ? deleteButton('Delete ' + (kind === 'plan' ? 'plan' : 'board')) : '');
  } else if (kind === 'setup') {
    dialog.innerHTML = formHeader(kind,'show setup',current) +
      `<label>Name<input name="name" maxlength="80" value="${html(model.name)}" required></label>
      <label>Cue plan<select name="planId" required>${selectOptions(show.plans,model.planId ?? show.planId)}</select></label>
      <label>Launchpad board<select name="boardId" required>${selectOptions(show.boards,model.boardId ?? show.boardId)}</select></label>
      <label>Readiness checklist, one item per line<textarea name="checklist" rows="4">${html((model.checklist ?? show.checklist).map(item => item.label).join('\n'))}</textarea></label>` +
      footer(current && current.id !== show.setupId ? deleteButton('Delete setup') : '');
  } else {
    dialog.innerHTML = formHeader(kind,'scheduled session',current) +
      `<label>Title<input name="title" maxlength="100" required value="${html(model.title)}"></label>
      <label>Start time on this computer<input name="at" type="datetime-local" required value="${html(localInput(model.at))}"></label>
      <label>Show setup <select name="setupId"><option value="">No linked setup</option>${selectOptions(show.setups,model.setupId)}</select></label>
      ${mode === 'live' ? `<label>Duration in minutes<input name="duration" type="number" min="1" max="1440" value="${Math.round((model.seconds ?? 3600)/60)}" required></label><p class="muted">Publish or link this event from Live desk after saving.</p>` : `<fieldset><legend>Simulated destinations</legend><ul class="checklist">${room.destinations.map(item => `<li><label class="check">
        <input type="checkbox" name="destinations" value="${html(item.id)}"${(model.destinations ?? room.destinations.map(destination => destination.id)).includes(item.id) ? ' checked' : ''}>
        <span>${html(item.name)}</span></label></li>`).join('')}</ul></fieldset>`}` + footer(current ? deleteButton('Delete session') : '');
  }
  dialog.setAttribute('aria-labelledby','editor-title');
  const form = dialog.querySelector('form');
  const errorNode = dialog.querySelector('#editor-feedback');
  const fail = text => { errorNode.textContent = text; errorNode.hidden = false; };
  let saving = false;
  dialog.oncancel=event=>{if(saving)event.preventDefault();};
  async function save(payload) {
    if (saving) return;
    saving = true;
    errorNode.hidden = true;
    const submit = form.querySelector('[type=submit]');
    submit.disabled = true;
    try {
      await send(payload);
      dialog.close();
    } catch (error) {
      fail(error.message);
    } finally {
      submit.disabled = false;
      saving = false;
    }
  }
  form.addEventListener('submit', event => {
    event.preventDefault();
    const values = formValue(form);
    if (reorderable) {
      readRows(form,kind,model);
      if (kind === 'plan' && !model.cues.length) {
        fail('Add a cue before saving this plan.');
        return;
      }
      const key = kind === 'plan' ? 'cues' : 'tiles';
      const identifier = kind === 'plan' ? 'planId' : 'boardId';
      void save({type:kind+'.save',...(id ? {[identifier]:id} : {}),name:values.name,[key]:model[key]});
    } else if (kind === 'setup') {
      const checklist = [...new Set(values.checklist.split('\n').map(text => text.trim()).filter(Boolean))].map(label => {
        const original = (model.checklist ?? show.checklist).find(item => item.label === label);
        return original ? {...original,label} : {label,done:false};
      });
      void save({type:'setup.save',...(id ? {setupId:id} : {}),name:values.name,planId:values.planId,boardId:values.boardId,checklist});
    } else {
      const destinations = mode === 'live' ? [] : new FormData(form).getAll('destinations');
      if (mode !== 'live' && !destinations.length) {
        fail('Choose a simulated destination for this session.');
        return;
      }
      const at = new Date(values.at);
      if (!Number.isFinite(at.valueOf())) { fail('Choose a valid local date and time.'); return; }
      void save({type:'schedule.save',...(id ? {id} : {}),title:values.title,at:at.toISOString(),destinations,setupId:values.setupId || null,
        ...(mode === 'live' ? {seconds:Number(values.duration)*60} : {})});
    }
  });
  if (kind === 'board') form.addEventListener('change',event => {
    if (!event.target.hasAttribute('data-tile-behavior') && !event.target.hasAttribute('data-action-choice')) return;
    const name = event.target.name;
    readRows(form,kind,model);
    dialog.querySelector('#editor-rows').innerHTML = rowsMarkup(kind,model);
    form.elements.namedItem(name)?.focus({preventScroll:true});
  });
  dialog.onclick = event => {
    const button = event.target.closest('[data-edit-operation]');
    if (!button || saving) return;
    const operation = button.dataset.editOperation;
    if (operation === 'cancel') {
      dialog.close();
      return;
    }
    if (operation === 'delete') {
      if (button.dataset.confirm !== 'true') {
        button.dataset.confirm = 'true';
        button.textContent = 'Confirm deletion';
        return;
      }
      const key = {plan:'planId',board:'boardId',setup:'setupId'}[kind] ?? 'id';
      void save({type:kind+'.delete',[key]:id});
      return;
    }
    const index = Number(button.dataset.row);
    const list = kind === 'plan' ? model.cues : model.tiles;
    readRows(form,kind,model);
    const items = kind === 'plan' ? model.cues : model.tiles;
    if (operation === 'add' && list.length < (kind === 'plan' ? 60 : 12)) {
      items.push(kind === 'plan' ? {title:'',script:'',seconds:0} : {label:'',commands:[{type:'cue.next'}]});
    } else if (operation === 'remove') {
      items.splice(index,1);
    } else if (operation === 'up' || operation === 'down') {
      const target = index + (operation === 'up' ? -1 : 1);
      [items[index],items[target]] = [items[target],items[index]];
    } else if (operation === 'add-action') {
      const lane = button.dataset.lane;
      (lane.startsWith('variant-') ? items[index].variants[Number(lane.slice(8))].commands : items[index][lane]).push({type:'cue.next'});
    } else if (operation === 'remove-action') {
      const lane = button.dataset.lane;
      (lane.startsWith('variant-') ? items[index].variants[Number(lane.slice(8))].commands : items[index][lane]).splice(Number(button.dataset.step),1);
    } else if (operation === 'add-option') {
      (items[index].variants ??= []).push({label:'',commands:[{type:'cue.next'}]});
    } else if (operation === 'remove-option') {
      items[index].variants.splice(Number(button.dataset.variant),1);
    }
    const container = dialog.querySelector('#editor-rows');
    const scroll = container.scrollTop;
    container.innerHTML = rowsMarkup(kind,model);
    container.scrollTop = operation === 'add' ? container.scrollHeight : scroll;
    const nextFocus = container.querySelector(operation === 'add'
      ? `.editor-row:last-child input` : `[data-row="${operation === 'up' ? Math.max(0,index-1) : operation === 'down' ? index+1 : index}"]`);
    nextFocus?.focus({preventScroll:true});
  };
  dialog.showModal();
  if (kind === 'board' && mode === 'live') fillIntegrationLists(dialog);
}
