import {applyAutomation, initialAutomation, reactToMessage} from './automation.mjs';
import {applyStreamWidgets,projectChatFeed} from './stream-widgets.mjs';
import {applyQuiz, initialQuiz, projectQuiz, viewerQuizCommand} from './quiz.mjs';

const platforms = ['twitch', 'kick', 'youtube', 'local'];
const destinationStates = ['ready', 'offline', 'reconnecting'];
const widgetIds = ['lowerThird', 'timer', 'goal', 'sponsor', 'clock'];
const extraWidgets = () => ({sponsor:{title:'Sponsor',text:'',visible:false},clock:{title:'Local time',visible:false}});
const blankGraphics = () => ({draft:null,program:null});
const EXAMPLE_VIEWERS = ['Cedar', 'Moss', 'River', 'Skye'];

const text = (value, label, max) => {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max || /[\u0000-\u001f\u007f]/u.test(value)) {
    throw new Error(`Enter ${label} in 1 to ${max} characters.`);
  }
  return value.trim();
};

const number = (value, label, min, max) => {
  if (!Number.isSafeInteger(value) || value < min || value > max) {
    throw new Error(`Enter ${label} from ${min} to ${max}.`);
  }
  return value;
};

const fold = value => value.normalize('NFKC').toLowerCase();
const blankStats = () => ({received: 0, held: 0, approved: 0, dismissed: 0, featured: 0, votes: 0, goals: 0});

function respondToMessage(room, message, context) {
  if (context.claimMessage?.(message)) return;
  reactToMessage(room,message,context);
  const answer = viewerQuizCommand(room.quiz,{text:message.text,viewerId:`${message.platform}:${fold(message.name)}`,now:context.now});
  if (answer) applyQuiz(room,answer,context);
}

export function initialRoom(now) {
  return {
    viewers: EXAMPLE_VIEWERS,
    messages: [
      {id: 'question-cedar', name: 'Cedar', text: 'What should we vote on for the last round?', platform: 'twitch', at: now - 120000, status: 'visible'},
      {id: 'question-moss', name: 'Moss', text: 'Can we start with a quick Q&A?', platform: 'youtube', at: now - 60000, status: 'visible'},
    ],
    featured: null,
    filters: {words: ['example-spam']},
    automation: initialAutomation(),
    poll: null,
    quiz: initialQuiz(),
    widgets: {
      lowerThird: {text: 'Community night', visible: false},
      timer: {title: 'Next segment', duration: 90, remaining: 90, endsAt: null, visible: false},
      goal: {title: 'Community points', target: 25, value: 0, visible: false},
      ...extraWidgets(),
    },
    graphics: blankGraphics(),
    schedule: [],
    destinations: [
      {id: 'destination-twitch', name: 'Twitch fixture', status: 'ready'},
      {id: 'destination-kick', name: 'Kick fixture', status: 'ready'},
      {id: 'destination-youtube', name: 'YouTube fixture', status: 'offline'},
    ],
    stats: {...blankStats(), received: 2},
    recap: [],
  };
}

function submit(room, command, context) {
  const {now, id} = context;
  if (!platforms.includes(command.platform)) throw new Error('Choose one of the fixture platforms.');
  const name = text(command.name, 'a fictional viewer name', 32);
  const message = text(command.text, 'a sample message', 400);
  const status = room.filters.words.some(word => fold(message).includes(fold(word))) ? 'held' : 'visible';
  const entry = {id: id(), name, text: message, platform: command.platform, at: now, status};
  room.messages.push(entry);
  if (room.messages.length > 120) {
    const removable = room.messages.findIndex(item => item.id !== entry.id && item.id !== room.featured && item.status !== 'held');
    if (removable < 0) throw new Error('Review a held message before submitting another.');
    room.messages.splice(removable, 1);
  }
  room.stats.received++;
  if (status === 'held') room.stats.held++;
  else respondToMessage(room,entry,context);
}

function audience(room, command, context) {
  switch (command.type) {
    case 'audience.submit':
      submit(room, command, context);
      return true;
    case 'audience.review': {
      const item = room.messages.find(row => row.id === command.id);
      if (!item || item.status !== 'held') throw new Error('Choose a message waiting for review.');
      if (!['approve', 'dismiss'].includes(command.decision)) throw new Error('Choose Approve or Dismiss.');
      item.status = command.decision === 'approve' ? 'visible' : 'dismissed';
      room.stats[command.decision === 'approve' ? 'approved' : 'dismissed']++;
      if (item.status === 'visible') respondToMessage(room,item,context);
      return true;
    }
    case 'audience.feature':
      if (command.id !== null && !room.messages.some(row => row.id === command.id && row.status === 'visible')) {
        throw new Error('Approve a message before featuring it.');
      }
      if (command.id !== null && command.id !== room.featured) room.stats.featured++;
      room.featured = command.id;
      return true;
    case 'audience.filters':
      if (!Array.isArray(command.words) || command.words.length > 40) throw new Error('Enter up to 40 filter phrases.');
      room.filters.words = [...new Set(command.words.map(word => fold(text(word, 'a filter phrase', 48))))];
      return true;
    default:
      return false;
  }
}

function polls(room, command, {id}) {
  switch (command.type) {
    case 'poll.create': {
      if (room.poll?.open) throw new Error('Close the current poll before starting another.');
      const question = text(command.question, 'a question', 180);
      if (!Array.isArray(command.options) || command.options.length < 2 || command.options.length > 6) {
        throw new Error('Enter two to six answer options.');
      }
      const options = command.options.map(value => text(value, 'an answer option', 72));
      if (new Set(options.map(fold)).size !== options.length) throw new Error('Use a different label for each option.');
      const correct = command.correct == null ? null : number(command.correct, 'the correct option index', 0, options.length - 1);
      room.poll = {id: id(), question, options: options.map(label => ({id: id(), label, votes: 0})), open: true, correct, voters: []};
      return true;
    }
    case 'poll.vote': {
      if (!room.poll?.open) throw new Error('Open a poll before voting.');
      const option = room.poll.options.find(row => row.id === command.id);
      if (!option) throw new Error('Choose an answer from the current poll.');
      const voter = room.viewers.find(name => fold(name) === fold(text(command.voter, 'a fictional voter', 32)));
      if (!voter) throw new Error('Choose a viewer from the fictional audience.');
      if (room.poll.voters.includes(voter)) throw new Error(`${voter} already voted in this poll.`);
      room.poll.voters.push(voter);
      option.votes++;
      room.stats.votes++;
      return true;
    }
    case 'poll.close':
      if (!room.poll?.open) throw new Error('There is no open poll.');
      room.poll.open = false;
      return true;
    default:
      return false;
  }
}

function widgets(room, command, {now}) {
  const goal = room.widgets.goal;
  const timer = room.widgets.timer;
  switch (command.type) {
    case 'widget.toggle': {
      if (!widgetIds.includes(command.id)) throw new Error('Choose a widget.');
      if (command.visible !== undefined && typeof command.visible !== 'boolean') throw new Error('Choose Show or Hide.');
      const widget = room.widgets[command.id] ??= extraWidgets()[command.id];
      widget.visible = command.visible ?? !widget.visible;
      return true;
    }
    case 'widget.update': {
      const data = command.data;
      if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('Enter the widget settings.');
      if (command.id === 'lowerThird') room.widgets.lowerThird.text = text(data.text, 'lower-third text', 120);
      else if (command.id === 'sponsor') {
        const sponsor = room.widgets.sponsor ??= extraWidgets().sponsor;
        Object.assign(sponsor,{title:text(data.title,'a sponsor name',60),text:text(data.text,'a short sponsor message',160)});
      } else if (command.id === 'clock') {
        const clock = room.widgets.clock ??= extraWidgets().clock;
        clock.title = text(data.title,'a clock title',60);
      } else if (command.id === 'timer') {
        const title = text(data.title, 'a timer title', 60);
        const duration = number(data.duration, 'timer seconds', 1, 7200);
        if (duration !== timer.duration) Object.assign(timer, {duration, remaining: duration, endsAt: null});
        timer.title = title;
      } else if (command.id === 'goal') {
        const title = text(data.title, 'a goal title', 60);
        const target = number(data.target, 'a goal target', 1, 1000000);
        Object.assign(goal, {title, target});
      } else throw new Error('Choose a widget.');
      return true;
    }
    case 'timer.control':
      if (command.operation === 'start') {
        if (timer.endsAt > now) throw new Error('The timer is already running.');
        const resume = timer.remaining > 0 && timer.endsAt === null;
        timer.remaining = resume ? timer.remaining : timer.duration;
        timer.endsAt = now + timer.remaining * 1000;
      } else if (command.operation === 'pause') {
        if (timer.endsAt === null) throw new Error('The timer is already paused.');
        timer.remaining = Math.max(0, Math.ceil((timer.endsAt - now) / 1000));
        timer.endsAt = null;
      } else if (command.operation === 'reset') {
        timer.remaining = timer.duration;
        timer.endsAt = null;
      } else throw new Error('Choose Start, Pause, or Reset.');
      return true;
    case 'goal.adjust': {
      const delta = number(command.delta, 'a points adjustment', -1000000, 1000000);
      const previous = goal.value;
      goal.value = Math.min(1000000, Math.max(0, previous + delta));
      if (previous < goal.target && goal.value >= goal.target) room.stats.goals++;
      return true;
    }
    default:
      return false;
  }
}

function graphics(room, command) {
  if (!command.type.startsWith('graphic.')) return false;
  const graphics = room.graphics ??= blankGraphics();
  switch (command.type) {
    case 'graphic.stage':
      if (!['paper','forest','amber'].includes(command.theme)) throw new Error('Choose a graphic theme.');
      graphics.draft = {title:text(command.title,'a graphic title',80),text:text(command.text,'a graphic message',220),theme:command.theme};
      return true;
    case 'graphic.take':
      if (!graphics.draft) throw new Error('Stage a graphic before taking it live.');
      graphics.program = {...graphics.draft};
      return true;
    case 'graphic.clear':
      graphics.program = null;
      return true;
    default:return false;
  }
}

function schedule({room, show}, command, {now, id, mode, apply}) {
  switch (command.type) {
    case 'schedule.save': {
      const existing = room.schedule.find(event => event.id === command.id);
      if (command.id != null && !existing) throw new Error('This scheduled show no longer exists.');
      if (existing && existing.status !== 'planned') throw new Error('Only planned shows can be edited.');
      if (!existing && room.schedule.length >= 60) throw new Error('Remove a finished show before adding a new one.');
      const title = text(command.title, 'a show title', 100);
      const at = typeof command.at === 'string' ? Date.parse(command.at) : NaN;
      if (!Number.isFinite(at)) throw new Error('Choose a date and time.');
      if (mode !== 'live' && (!Array.isArray(command.destinations) || !command.destinations.length || command.destinations.length > room.destinations.length ||
          command.destinations.some(key => !room.destinations.some(row => row.id === key)))) throw new Error('Choose at least one fixture destination.');
      const seconds = mode === 'live' ? number(command.seconds ?? existing?.seconds ?? 3600,'a duration in seconds',60,86400) : undefined;
      const setupId = command.setupId === undefined ? existing?.setupId ?? null : command.setupId;
      if (setupId !== null && !show.setups.some(setup => setup.id === setupId)) throw new Error('Choose a saved show setup.');
      const next = {title,at:new Date(at).toISOString(),destinations:mode === 'live' ? [] : [...new Set(command.destinations)],setupId,
        ...(seconds ? {seconds} : {})};
      if (existing) Object.assign(existing, next);
      else room.schedule.push({id: id(), status: 'planned', ...next});
      room.schedule.sort((left, right) => left.at.localeCompare(right.at));
      return true;
    }
    case 'schedule.load-setup': {
      const event = room.schedule.find(row => row.id === command.id);
      if (!event || !['planned','live'].includes(event.status) || !event.setupId) throw new Error('Choose an upcoming show with a saved setup.');
      apply({type:'setup.apply',setupId:event.setupId});
      return true;
    }
    case 'schedule.delete': {
      const index = room.schedule.findIndex(event => event.id === command.id);
      if (index < 0) throw new Error('This scheduled show no longer exists.');
      if (room.schedule[index].status === 'live') throw new Error('Finish the current rehearsal before removing it.');
      if (mode === 'live' && room.publications?.some(row => row.eventId === command.id && ['confirmed','pending','uncertain'].includes(row.status))) {
        throw new Error('Resolve or cancel the connected provider event in Live desk before removing this show.');
      }
      room.schedule.splice(index, 1);
      return true;
    }
    case 'broadcast.start': {
      const event = room.schedule.find(row => row.id === command.id);
      if (event?.status !== 'planned') throw new Error('Choose a planned show.');
      if (room.schedule.some(row => row.status === 'live')) throw new Error('Finish the current rehearsal first.');
      if (!room.destinations.some(row => event.destinations.includes(row.id) && row.status === 'ready')) {
        throw new Error('Set at least one selected fixture destination to Ready.');
      }
      Object.assign(event, {status: 'live', startedAt: now, baseline: {...room.stats}});
      return true;
    }
    case 'broadcast.end': {
      const event = room.schedule.find(row => row.id === command.id);
      if (event?.status !== 'live') throw new Error('Choose the rehearsal that is running.');
      const totals = Object.fromEntries(Object.entries(room.stats).map(([key, value]) => [key, value - (event.baseline[key] ?? 0)]));
      room.recap.unshift({id: event.id, title: event.title, startedAt: event.startedAt, endedAt: now, totals,
        destinations: room.destinations.filter(row => event.destinations.includes(row.id)).map(row => ({...row}))});
      room.recap = room.recap.slice(0, 24);
      event.status = 'done';
      event.endedAt = now;
      delete event.baseline;
      return true;
    }
    case 'destination.set': {
      const destination = room.destinations.find(row => row.id === command.id);
      if (!destination || !destinationStates.includes(command.status)) throw new Error('Choose a fixture destination and a valid status.');
      destination.status = command.status;
      return true;
    }
    default:
      return false;
  }
}

export function applyRoom(model, command, context) {
  const {room} = model;
  if (command.type==='counter.remove' && model.show.boards.some(b=>b.tiles.some(tile=>
      [tile.commands,tile.alternateCommands,...(tile.variants??[]).map(v=>v.commands)].some(lane=>
        lane?.some(a=>a.type==='counter.adjust'&&a.id===command.id))))) {
    throw new Error('Remove the linked Launchpad action before deleting this counter.');
  }
  if (applyStreamWidgets(room,command,context)) return true;
  return audience(room, command, context) || polls(room, command, context) || widgets(room, command, context) ||
    graphics(room, command) || schedule(model, command, context) || applyAutomation(room, command, context) || applyQuiz(room, command, context);
}

export function projectRoom(model, clock, messages=model.room.messages) {
  const {room, show} = model;
  const message = room.messages.find(item => item.id === room.featured && item.status === 'visible');
  const featured = message ? {name: message.name, text: message.text, platform: message.platform} : null;
  const poll = room.poll ? {question: room.poll.question, options: room.poll.options.map(option => ({...option})),
    open: room.poll.open, total: room.poll.voters.length, correct: room.poll.open ? null : room.poll.correct} : null;
  const showTitle = room.schedule.find(event => event.status === 'live')?.title ??
    (show.run ? show.plans.find(plan => plan.id === show.run.planId)?.name : null) ?? null;
  return {clock, widgets: structuredClone({...extraWidgets(),...room.widgets}), featured, poll, showTitle,
    chatFeed:projectChatFeed(room.chatFeed,messages,clock),
    counters:(room.counters??[]).filter(item=>item.visible).map(({id,name,value})=>({id,name,value})),
    graphic:room.graphics?.program ? {...room.graphics.program} : null, quiz:projectQuiz(room.quiz,clock)};
}
