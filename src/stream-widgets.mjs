// Only approved, non-command messages are eligible for the opt-in OBS source.
const networks = ['any','local','twitch','youtube','kick'];
const limit = 999999999;
const integer = (n,min,max) => Number.isSafeInteger(n) && n>=min && n<=max;
const amount = n => {
  if (!integer(n,-limit,limit)) throw new Error('Enter a whole counter value between -999999999 and 999999999.');
  return n;
};
const validFeed = f => f && typeof f.enabled==='boolean' && networks.includes(f.platform) &&
  integer(f.lines,1,30) && integer(f.seconds,5,120);
const validCounter = c => c && typeof c.id==='string' && /^[\w-]{1,96}$/.test(c.id) &&
  typeof c.name==='string' && c.name.trim() && c.name.length<=60 && !/[\x00-\x1f\x7f]/.test(c.name) &&
  integer(c.value,-limit,limit) && typeof c.visible==='boolean';
export function validStreamWidgets(room) {
  return (room.chatFeed===undefined || (validFeed(room.chatFeed) && Number.isFinite(room.chatFeed.since))) &&
    (room.counters===undefined || (Array.isArray(room.counters) && room.counters.length<=40 &&
      room.counters.every(validCounter) && new Set(room.counters.map(c=>c.id)).size===room.counters.length));
}

export function projectChatFeed(config,messages,now) {
  if (!config?.enabled || !validFeed(config)) return [];
  const rows=[];
  for(let i=messages.length-1;i>=0 && rows.length<config.lines;i--){
    const {name,text,platform,provider,at,status,replayed}=messages[i];
    const network=provider??platform;
    if(status!=='visible'||replayed||typeof text!=='string'||typeof name!=='string'||
       !Number.isFinite(at)||at<config.since||at>now+5000||at+1000*config.seconds<=now||
       !networks.includes(network)||(config.platform!=='any'&&config.platform!==network)||
       /^[\s\u200b]*[!/]/u.test(text)||/!(?:link|password)\b/i.test(text)) continue;
    rows.push({name,text,platform:network,expiresAt:at+1000*config.seconds});
  }
  return rows.reverse();
}

export function applyStreamWidgets(room,cmd,{now,id}) {
  if(cmd.type==='chatFeed.save'){
    if (!validFeed(cmd)) throw new Error('Choose a chat source, 1–30 lines and 5–120 seconds.');
    const {enabled,platform,lines,seconds}=cmd;
    room.chatFeed={enabled,platform,lines,seconds,since:room.chatFeed?.enabled&&enabled?room.chatFeed.since:now};
    return true;
  }
  if(!cmd.type.startsWith('counter.'))return false;
  const counters=room.counters??=[];
  const cleanName = name=>typeof name==='string'?name.trim():'';
  const sameName = (name,except)=>counters.some(c=>c!==except && c.name.toLowerCase()===name.toLowerCase());
  if(cmd.type==='counter.create'||cmd.type==='counter.import'){
    const rows=cmd.type==='counter.create'?[{id:id(),name:cmd.name,value:cmd.value??0}]:cmd.counters;
    if(!Array.isArray(rows)||!rows.length||rows.length+counters.length>40) throw new Error('Choose at least one counter and keep up to 40 in this mode.');
    for(const row of rows){
      const next={id:row?.id,name:cleanName(row?.name),value:row?.value,visible:false};
      if(!validCounter(next)) throw new Error('Check the counter ID, name and whole number value.');
      if(counters.some(c=>c.id===next.id)||sameName(next.name)) throw new Error('That counter already exists. No counters imported.');
      counters.push(next);
    }
    return true;
  }
  const item=counters.find(c=>c.id===cmd.id);
  if(!item) throw new Error('Choose an existing counter.');
  if(cmd.type==='counter.adjust'){
    if(cmd.operation==='reset')item.value=0;
    else if(cmd.operation==='set')item.value=amount(cmd.amount);
    else if(cmd.operation==='add')item.value=amount(item.value+amount(cmd.amount));
    else throw new Error('Choose Add, Set or Reset.');
  }else if(cmd.type==='counter.toggle' && typeof cmd.visible==='boolean'){
    item.visible=cmd.visible;
  }else if(cmd.type==='counter.rename'){
    const name=cleanName(cmd.name);
    if(!validCounter({...item,name})||sameName(name,item))throw new Error('Choose a unique name of up to 60 characters.');
    item.name=name;
  }else if(cmd.type==='counter.remove'){
    if(room.automation?.rules.some(r=>r.counterId===item.id))throw new Error('Remove the linked chat rule before deleting this counter.');
    room.counters=counters.filter(c=>c!==item);
  }else throw new Error('Choose a counter action.');
  return true;
}
