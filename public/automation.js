import {badge, command as button, html, row, rows, section, title} from './ui.js';

const actionLabels = {
  points: 'Add points to the goal', 'show-timer': 'Show the countdown', 'next-cue': 'Advance Cue Cards',
  'feature-message': 'Feature the approved message',
  counter: 'Add to a stream counter',
};
const editors = {
  live:{drafts:new Map(),open:new Set(),errors:new Map()},
  rehearsal:{drafts:new Map(),open:new Set(),errors:new Map()},
};
const detail = (label, body, attributes = '') => `<details${attributes}><summary>${html(label)}</summary>${body}</details>`;

function editor(rule, {drafts,errors},counters=[]) {
  const key = rule?.id ?? 'new';
  const initial = rule ?? {label: '', phrase: '', platform: 'any', action: 'points', cooldown: 15, points: 1};
  const value = {...initial, ...drafts.get(key)};
  return `<form data-automation-form data-rule="${html(key)}">
    <div class="field-row">
      <label>Rule name<input name="label" maxlength="60" required value="${html(value.label)}"></label>
      <label>Chat command<input name="phrase" maxlength="25" required placeholder="!points" value="${html(value.phrase)}"></label>
    </div>
    <div class="field-row">
      <label>Platform<select name="platform">${['any','local','twitch','kick','youtube'].map(key =>
        `<option value="${key}"${value.platform === key ? ' selected' : ''}>${title(key)}</option>`).join('')}</select></label>
      <label>Action<select name="action">${Object.entries(actionLabels).map(([key,label]) =>
        `<option value="${key}"${value.action === key ? ' selected' : ''}>${html(label)}</option>`).join('')}</select></label>
    </div>
    <div class="field-row">
      <label>Cooldown in seconds<input name="cooldown" type="number" min="0" max="3600" value="${html(value.cooldown)}" required></label>
      <label data-rule-points${!['points','counter'].includes(value.action) ? ' hidden' : ''}>Points<input name="points" type="number" min="1" max="1000" value="${html(value.points || 1)}"></label>
      <label data-rule-counter${value.action !== 'counter' ? ' hidden' : ''}>Counter<select name="counterId">
        ${counters.length?counters.map(c=>`<option value="${html(c.id)}"${value.counterId===c.id?' selected':''}>${html(c.name)}</option>`).join(''):'<option value="">Add a counter in Widgets first</option>'}
      </select></label>
    </div>
    <button type="submit" class="primary small">${rule ? 'Save rule' : 'Add rule'}</button>
    <p class="muted" role="alert" data-rule-error${errors.has(key) ? '' : ' hidden'}>${html(errors.get(key))}</p>
  </form>`;
}

export function renderAutomation(room, mode) {
  const value = room.automation ?? {enabled: false, rules: [], runs: []};
  const panel = editors[mode] ?? editors.rehearsal;
  const saved = value.rules.map(rule => row(`<strong>${html(rule.label)}</strong>
    <p>${html(rule.phrase)} · ${actionLabels[rule.action]} · ${title(rule.platform)}</p>`,
    button(rule.enabled ? 'Pause rule' : 'Enable rule', 'automation.toggle', {id:rule.id, enabled:!rule.enabled}) +
      detail('Edit rule', editor(rule,panel,room.counters) + button('Remove rule','automation.remove',{id:rule.id}),
        ` data-rule-edit="${html(rule.id)}"${panel.open.has(rule.id) ? ' open' : ''}`)));
  const runs = rows(value.runs.slice(0, 6).map(run => row(`<strong>${html(run.label)}</strong><p>${html(run.message)}</p>`,
    badge(title(run.status),run.status === 'applied' ? 'good' : 'warn'))), 'Run a test chat command to see the result.');
  const description = mode === 'live'
    ? 'A live chat message that passes review can start with a saved command. Enable live rules in Live desk before running these controls on stream.'
    : 'An approved test message can start with a saved command to run a control.';
  return section('Chat command rules', `<p class="muted">${description}</p>
    ${rows(saved,'Add a rule to connect a chat command to a widget, goal, or cue.')}
    <details data-rule-edit="new"${panel.open.has('new') ? ' open' : ''}><summary>Add a rule</summary>${editor(undefined,panel,room.counters)}</details>
    ${value.runs.length ? detail('Recent rule runs', runs) : ''}`, {actions:button(value.enabled ? 'Pause rules' : 'Enable rules',
      'automation.switch',{enabled:!value.enabled})});
}

export function bindAutomation(container, send, mode, refresh) {
  const {drafts,open,errors} = editors[mode] ?? editors.rehearsal;
  const capture = form => drafts.set(form.dataset.rule, Object.fromEntries(new FormData(form)));
  for (const form of container.querySelectorAll('[data-automation-form]')) {
    form.addEventListener('input', () => capture(form));
    form.addEventListener('change', () => {
      capture(form);
      const action=form.elements.namedItem('action').value;
      form.querySelector('[data-rule-points]').hidden = !['points','counter'].includes(action);
      form.querySelector('[data-rule-counter]').hidden = action!=='counter';
    });
    form.addEventListener('submit', async event => {
      event.preventDefault();
      const key = form.dataset.rule;
      const value = Object.fromEntries(new FormData(form));
      const submitted = drafts.get(key);
      errors.delete(key);
      try {
        await send({type:'automation.save', ...(key === 'new' ? {} : {id:key}),
          label:value.label, phrase:value.phrase, platform:value.platform, action:value.action,
          cooldown:Number(value.cooldown), points:Number(value.points),counterId:value.counterId});
        if (drafts.get(key) === submitted) {
          drafts.delete(key);
          if (key === 'new') open.delete(key);
        }
      } catch (error) {
        open.add(key);
        errors.set(key,error.message);
      } finally {
        refresh();
      }
    });
  }
  for (const details of container.querySelectorAll('[data-rule-edit]')) {
    details.addEventListener('toggle', () => {
      if (!details.isConnected) return;
      if (details.open) open.add(details.dataset.ruleEdit);
      else open.delete(details.dataset.ruleEdit);
    });
  }
}
