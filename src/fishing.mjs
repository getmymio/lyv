// One ephemeral lake per control mode. Only the server owns bite times and rolls.
const berths = 12;
const maxQueue = 48;
const seatTimeout = 90000;
const tackle = ['worm','fly','lure'];
const bases = {common:10, uncommon:35, rare:70, legendary:140};

// Percent chances in tackle order. Every bait has the same odds by rarity.
const species = [
  ['Perch',     'common',    150,  950, [40,18,12]],
  ['Roach',     'common',    100,  700, [15,37,43]],
  ['Trout',     'uncommon',  600, 2500, [12,26, 5]],
  ['Carp',      'uncommon', 1000, 4000, [18, 4,25]],
  ['Pike',      'rare',     2200, 6400, [ 5, 2,12]],
  ['Arctic char','rare',    1500, 5000, [ 8,11, 1]],
  ['Golden koi','legendary',5000,10000, [ 2, 1, 1]],
  ['Lake giant','legendary',7200,14000, [ 0, 1, 1]],
].map(([fish,rarity,min,max,odds]) => ({fish,rarity,min,max,base:bases[rarity],odds}));

export function rollCatch(bait, random) {
  let roll = random()*100;
  const {fish,rarity,min,max,base} = species.find(row => (roll -= row.odds[tackle.indexOf(bait)]) < 0);
  const grams = min + Math.floor(random()*(max-min+1));
  return {fish,rarity,grams,points:base + Math.floor(grams/100)};
}

function parse(text) {
  return /^!(?:(fish|chair|reel|bucket|leave)|bait\s+(worm|fly|lure))$/.exec(text.trim().toLowerCase());
}

function check(valid, message, status = 409) {
  if (!valid) throw Object.assign(new Error(message),{status});
}

export function createFishing({clock = Date.now, random = Math.random} = {}) {
  const players = new Map();
  const seats = new Map();
  const names = new Set();
  const waiting = new Set();
  let phase = 'idle', autoReel = true, anonymous = false, minutes = 0;
  let started = 0, paused = 0, end = 0, revision = 0, total = 0;
  let history = [], notice = '', noticeUntil = 0;

  function announce(message, now) {
    notice = message;
    noticeUntil = now+5500;
    revision++;
  }

  function cast(player, now) {
    player.state = 'waiting';
    player.due = now+3000+Math.floor(random()*5001);
    // A new bait or another viewer reeling first cannot change this cast.
    player.castBait = player.bait;
    player.pending = rollCatch(player.castBait,random);
    player.catch = null;
    player.active = now;
    revision++;
  }

  function land(player, now) {
    const result = player.pending;
    player.pending = null;
    player.state = 'caught';
    player.due = now+5500;
    player.catch = result;
    player.score += result.points;
    player.count++;
    if (result.points > player.best) {
      player.best = result.points;
      player.trophy = result.fish;
    }
    total++;
    history.unshift({label:player.label,...result});
    history.length = Math.min(6,history.length);
    announce(player.label+' landed a '+result.fish+' · '+result.grams+' g · +'+result.points+' pts',now);
  }

  function board(player, now) {
    let slot = 1;
    while (seats.has(slot)) slot++;
    seats.set(slot,player);
    Object.assign(player,{slot,active:now,state:'idle',catch:null,due:0});
    if (player.castOnJoin) cast(player,now);
    player.castOnJoin = false;
    revision++;
  }

  function leave(player, now) {
    waiting.delete(player);
    seats.delete(player.slot);
    Object.assign(player,{slot:0,chair:false,castOnJoin:false,state:'idle',catch:null});
    if (waiting.size && seats.size < berths) {
      const next = waiting.values().next().value;
      waiting.delete(next);
      board(next,now);
      announce(next.label+' has a spot on the dock',now);
    }
    revision++;
  }

  function finish() {
    phase = 'ended';
    waiting.clear();
    for (const player of seats.values()) {
      if (player.state !== 'caught') player.state = 'idle';
    }
    notice = '';
    revision++;
  }

  function tick(now = clock()) {
    if (phase !== 'open') return revision;
    const until = end ? Math.min(end,now) : now;
    for (const player of seats.values()) {
      if (player.state === 'waiting' && player.due <= until) {
        player.state = 'bite';
        player.due += autoReel ? 2000 : 18000;
        revision++;
      }
      if (player.state === 'bite' && player.due <= until) {
        if (autoReel) land(player,player.due);
        else {
          player.state = 'missed';
          announce(player.label+' lost a fish · Cast again with !fish',player.due);
          player.due += 4000;
        }
      }
      if ((player.state === 'caught' || player.state === 'missed') && player.due <= until) {
        player.state = 'idle';
        player.catch = null;
        revision++;
      }
      if (until-player.active >= seatTimeout) leave(player,until);
    }
    if (notice && noticeUntil <= until) { notice = ''; revision++; }
    if (end && now >= end) finish();
    return revision;
  }

  function control(options) {
    const now = clock();
    tick(now);
    switch (options?.action) {
      case 'start': {
        check(phase === 'idle','Clear the previous round before starting another.');
        const {minutes:length = 0, autoReel:auto = true, anonymous:hide = false} = options;
        check([0,5,10,15,30].includes(length) && typeof auto === 'boolean' && typeof hide === 'boolean',
          'Choose a round length, reel mode and name display.',422);
        minutes = length;
        autoReel = auto;
        anonymous = hide;
        started = now;
        end = minutes ? now + minutes*60000 : 0;
        phase = 'open';
        break;
      }
      case 'pause':
        check(phase === 'open','Start fishing before pausing.');
        paused = now;
        phase = 'paused';
        break;
      case 'resume': {
        check(phase === 'paused','This round is not paused.');
        const shift = now-paused;
        if (end) end += shift;
        noticeUntil += shift;
        for (const player of seats.values()) { player.due += shift; player.active += shift; }
        phase = 'open';
        break;
      }
      case 'finish':
        check(['open','paused'].includes(phase),'There is no active round.');
        finish();
        break;
      case 'clear':
        check(phase === 'ended','Finish this round before clearing its scores.');
        reset();
        break;
      default: check(false,'Choose a fishing control.',422);
    }
    revision++;
  }

  function reset() {
    players.clear();
    names.clear();
    seats.clear();
    waiting.clear();
    history = [];
    notice = '';
    phase = 'idle';
    total = end = 0;
    revision++;
  }

  function claims(message) {
    return (phase === 'open' || phase === 'paused') && message.at >= started && Boolean(parse(message.text));
  }

  function receive(message) {
    const now = clock();
    tick(now);
    if (!claims(message)) return false;
    const [,verb,bait] = parse(message.text);
    if (phase === 'paused' && verb !== 'leave') return true;
    const id = JSON.stringify([message.provider ?? message.platform, message.authorId ?? message.name.normalize('NFKC').toLowerCase()]);
    let player = players.get(id);
    if (!player) {
      if (verb === 'reel' || verb === 'leave' || verb === 'bucket') return true;
      if (players.size >= 5000 || waiting.size >= maxQueue) {
        announce('The lake is full · Please try again later',now);
        return true;
      }
      const number = players.size+1;
      const short = Array.from(message.name.replace(/[^\p{L}\p{M}\p{N} _.-]/gu,'').trim()).slice(0,14).join('');
      let label = anonymous || !short ? 'Angler '+number : short;
      if (names.has(label.toLowerCase())) label = label.slice(0,10)+'#'+number;
      names.add(label.toLowerCase());
      player = {number,label,score:0,count:0,best:0,chair:false,bait:'worm',slot:0};
      players.set(id,player);
    }
    if (verb === 'leave') {
      if (player.slot || waiting.has(player)) leave(player,phase === 'paused' ? paused : now);
      return true;
    }
    if (verb === 'bucket') {
      const trophy = player.trophy ? ' · Best '+player.trophy+' (+'+player.best+')' : '';
      announce(player.label+' · '+player.count+' caught · '+player.score+' pts'+trophy,now);
      return true;
    }
    if (!player.slot) {
      if (verb === 'reel') return true;
      if (seats.size < berths) {
        board(player,now);
        if (anonymous) announce(player.label+' joined the dock · !bucket shows your number and score',now);
      }
      else {
        if (!waiting.has(player) && waiting.size >= maxQueue) {
          announce('The dock queue is full · Try again later',now);
          return true;
        }
        waiting.add(player);
        if (verb === 'fish') player.castOnJoin = true;
        announce(player.label+' · Waiting for a seat · #'+([...waiting].indexOf(player)+1),now);
      }
    }
    if (bait) {
      player.bait = bait;
      announce(player.label+' · Next cast with '+bait,now);
    } else if (verb === 'chair') {
      player.chair = !player.chair;
      revision++;
    } else if (verb === 'fish' && player.slot && !['waiting','bite'].includes(player.state)) {
      cast(player,now);
    } else if (verb === 'reel' && player.state === 'bite') {
      land(player,now);
    } else return true;
    player.active = now;
    return true;
  }

  function snapshot() {
    const now = clock();
    tick(now);
    const remaining = end && phase !== 'ended' ? Math.max(0,end-(phase === 'paused' ? paused : now)) : 0;
    const anglers = [...seats.values()].map(({slot,label,chair,state,bait,castBait,score,catch:result}) =>
      ({slot,label,chair,state,bait,castBait:state === 'waiting' || state === 'bite' ? castBait : null,score,catch:result}));
    const leaderboard = [...players.values()].filter(p => p.count)
      .sort((a,b) => b.score-a.score || b.best-a.best || a.number-b.number)
      .slice(0,12).map(({label,score,count,best}) => ({label,score,count,best}));
    return {phase,autoReel,anonymous,minutes,remaining,revision,anglers,leaderboard,
      total,waiting:waiting.size,notice,history,species};
  }

  return {control,tick,snapshot,claims,receive,reset};
}
