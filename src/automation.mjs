const platforms = ['any', 'local', 'twitch', 'kick', 'youtube'];
const actions = ['points', 'show-timer', 'next-cue', 'feature-message','counter'];

export const initialAutomation = () => ({enabled: false, rules: [], runs: []});

function ruleSettings(command, id) {
  const label = typeof command.label === 'string' ? command.label.trim() : '';
  const phrase = typeof command.phrase === 'string' ? command.phrase.trim().toLowerCase() : '';
  if (!label || label.length > 60 || /[\u0000-\u001f\u007f]/u.test(label)) throw new Error('Give the rule a name of up to 60 characters.');
  if (!/^![a-z0-9_-]{1,24}$/u.test(phrase)) throw new Error('Enter a command such as !points or !next.');
  if (!platforms.includes(command.platform) || !actions.includes(command.action)) throw new Error('Choose a platform and an action.');
  if (!Number.isSafeInteger(command.cooldown) || command.cooldown < 0 || command.cooldown > 3600) {
    throw new Error('Use a cooldown of 0 to 3600 seconds.');
  }
  const changesValue = ['points','counter'].includes(command.action);
  const points = changesValue ? command.points : 0;
  if (changesValue && (!Number.isSafeInteger(points) || points < 1 || points > 1000)) {
    throw new Error('Enter 1 to 1000 points.');
  }
  return {id, label, phrase, platform: command.platform, action: command.action, cooldown: command.cooldown,
    points, counterId:command.action==='counter'?command.counterId:undefined, enabled: command.enabled !== false, lastAt: null};
}

export function applyAutomation(room, command, {id}) {
  if (!command.type.startsWith('automation.')) return false;
  const config = room.automation ??= initialAutomation();
  if (command.type === 'automation.switch') {
    if (typeof command.enabled !== 'boolean') throw new Error('Choose Enable or Pause rules.');
    config.enabled = command.enabled;
    return true;
  }
  if (command.type === 'automation.save') {
    const existing = config.rules.find(row => row.id === command.id);
    if (command.id != null && !existing) throw new Error('Choose a saved rule to edit.');
    if (!existing && config.rules.length >= 20) throw new Error('Keep up to 20 saved rules.');
    const next = ruleSettings({...command, enabled: command.enabled ?? existing?.enabled}, existing?.id ?? id());
    if(next.action==='counter' && !room.counters?.some(c=>c.id===next.counterId)) throw new Error('Create a counter in Widgets and select it here.');
    if (config.rules.some(rule => rule.id !== next.id && rule.platform === next.platform && rule.phrase === next.phrase)) {
      throw new Error('This command is already assigned on the selected platform.');
    }
    if (existing) {
      if (['phrase','platform','action','points','counterId','cooldown'].every(key => existing[key] === next[key])) next.lastAt = existing.lastAt;
      Object.assign(existing, next);
    }
    else config.rules.push(next);
    return true;
  }
  if (command.type === 'automation.remove') {
    const index = config.rules.findIndex(row => row.id === command.id);
    if (index < 0) throw new Error('Choose a saved rule.');
    config.rules.splice(index, 1);
    return true;
  }
  if (command.type === 'automation.toggle') {
    const rule = config.rules.find(row => row.id === command.id);
    if (!rule || typeof command.enabled !== 'boolean') throw new Error('Choose a rule and its state.');
    rule.enabled = command.enabled;
    return true;
  }
  return false;
}

function commandFor(rule, message) {
  switch (rule.action) {
    case 'points': return {type: 'goal.adjust', delta: rule.points};
    case 'counter': return {type:'counter.adjust', id:rule.counterId,operation:'add',amount:rule.points};
    case 'show-timer': return {type: 'widget.toggle', id: 'timer', visible: true};
    case 'next-cue': return {type: 'cue.next'};
    case 'feature-message': return {type: 'audience.feature', id: message.id};
    default: return null;
  }
}

export function reactToMessage(room, message, {apply, now, id}) {
  const config = room.automation;
  if (!config?.enabled || message.status !== 'visible') return;
  const phrase = message.text.split(/\s/u, 1)[0].toLowerCase();
  const matches = config.rules.filter(rule => rule.enabled && rule.phrase === phrase);
  const rule = matches.find(row => row.platform === message.platform) ?? matches.find(row => row.platform === 'any');
  if (!rule) return;
  const command = commandFor(rule, message);
  const entry = {id: id(), label: rule.label, at: now, status: 'applied', message: 'Action applied.'};
  if (rule.lastAt !== null && now < rule.lastAt + rule.cooldown * 1000) {
    entry.status = 'skipped';
    entry.message = 'Cooldown is still running.';
  } else if (command) {
    try {
      apply(command);
      rule.lastAt = now;
    } catch (error) {
      entry.status = 'skipped';
      entry.message = error.message || 'This action is unavailable now.';
    }
  }
  config.runs = [entry, ...config.runs].slice(0, 40);
}
