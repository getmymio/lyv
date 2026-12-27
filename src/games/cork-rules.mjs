export const rules=Object.freeze({
  SEATS:99, SALES:10, LAST_JOIN:8, FIRST_BLEND:6, WINDOW_MS:30000, RELAXED_MS:40000,
  DEPART_MS:5000, BARE_GUARD_MS:10000, MARK_MS:12000, LICENSED:4, COMMISSION:6,
  STANDARD:7, BOLD:9, SLIPS:2, RECALL_COST:5, PEARLS:1, REPAIR_LIMIT:1, FEE:2,
  STRIKES:2, FINE:2, STAIN:3, APPRENTICE:45, WARRANT:55, MASTER:60,
  CERT_COST:2, FILTER_UPPER:7, FILTER_LOWER:4,
});

// Job 0 needs the standard herb to have worn off. Jobs 1 and 2 need
// the corresponding bold herb to have worn off, in the order shown.
const book=[
  ['Courier','Slip past the guard','hush','veil','Ring the bell','Show the lamp','Display the seal'],
  ['Baker','Hide the frozen initials','ember','veil','Keep ice cream frozen','Show the cake','Raise the banner'],
  ['Fiddler','Escape an encore','veil','hush','Lead with a torch','Play the first dance','Call the toast'],
  ['Cellarer','Quiet a rattling cask','hush','ember','Sound the horn','Preserve snow','Guard the ice swan'],
  ['Clerk','Hide a wax impression','veil','ember','Flash a silver badge','Keep wax firm','Carry the ice key'],
  ['Courier','Cross the frost garden','veil','hush ember','Show a pass','Call the watch','Carry the ice crown'],
  ['Baker','Stop the frozen pie singing','ember','hush veil','Preserve the ice rose','Lead the hymn','Unveil the cake'],
  ['Fiddler','Escape an icy rehearsal','hush','veil ember','Tune the strings','Light the aisle','Preserve the wax score'],
  ['Cellarer','Smuggle a noisy cold parcel','veil','hush ember','Wave a flag','Blow a whistle','Cool the custard'],
  ['Clerk','Open a frozen lock in secret','ember','hush veil','Seal the warrant','Announce the couple','Display the rings'],
];
export const cards=Object.freeze(book.map(([guest,request,standard,bold,...jobs],i)=>Object.freeze({
  id:i+1,guest,request,standard,bold:Object.freeze(bold.split(' ')),jobs:Object.freeze(jobs),
})));

const variants={
  undermine:{
    guests:['Tram runner','Foundry cook','Horn tester','Coolant hauler','Customs clerk'],
    jobs:{hush:['Blow the whistle','Call the train'],veil:['Show the flare','Raise a signal'],ember:['Cool the canister','Keep the brakes cool']},
    requests:['Load the midnight tram','Send the last freight'],
  },
  zaun:{
    guests:['Lift runner','Canteen cook','Organ player','Sump hauler','Filter clerk'],
    jobs:{hush:['Sound the siren','Call the lift'],veil:['Raise a work lamp','Light the steps'],ember:['Chill the cell','Cool the pump']},
    requests:['Supply the lower station','Reach the upper market'],
  },
};
export function cardFor(service,campaign){
  const card=cards[service-1];
  if(!card||campaign==='europe')return card;
  const {guests,jobs,requests}=variants[campaign];
  const [first,second=first]=card.bold;
  return {...card,guest:guests[(service-1)%5],request:requests[Number(service>=rules.FIRST_BLEND)],
    jobs:[jobs[card.standard][0],jobs[first][0],jobs[second][1]]};
}

export function stamps(n,offset){
  const i=(n-1+offset)%25;
  return [1+i%5,6+(Math.floor(i/5)+2*(i%5))%5];
}

export function quote(service,recipe,route,stamped){
  const card=cards[service-1];
  if(!card||!Array.isArray(recipe))return null;
  const standard=recipe.length===1&&recipe[0]===card.standard;
  const bold=recipe.length===card.bold.length&&card.bold.every(h=>recipe.includes(h));
  if(route==='guild'&&recipe.length===1&&(standard||bold))return {price:stamped?rules.COMMISSION:rules.LICENSED,risks:[]};
  if(route==='back'&&standard)return {price:rules.STANDARD,risks:[0]};
  if(route===(service>=rules.FIRST_BLEND?'blend':'back')&&bold)return {price:rules.BOLD,risks:[1,2]};
  return null;
}

export function saleQuote(service,sale,merchant,campaign){
  const {route,recipe,cert}=sale;
  if(campaign==='zaun'&&service===rules.FIRST_BLEND&&!cert&&['upper','lower'].includes(route)){
    return {price:route==='upper'?rules.FILTER_UPPER:rules.FILTER_LOWER,risks:[]};
  }
  const offer=quote(service,recipe,route,merchant.stamps.includes(service));
  if(!cert||!offer)return offer;
  if(campaign!=='undermine'||service<rules.FIRST_BLEND||!merchant.cert||route==='guild')return null;
  return {...offer,price:offer.price-rules.CERT_COST};
}

export function parseOrder(text,{ticket,service,elapsedMs,campaign='europe'}){
  if(typeof text!=='string'||!Number.isSafeInteger(ticket)||ticket<1)return null;
  const words=text.trim().toLowerCase().split(/\s+/);
  const verb=words.shift();
  if(/^\d+$/.test(words.at(-1))){
    if(Number(words.pop())!==ticket)return null;
  }else if(verb!=='!brew'||words.length!==1||service>1&&elapsedMs<rules.BARE_GUARD_MS)return null;
  if(['!recall','!pass','!cancel'].includes(verb)&&!words.length)return {kind:verb.slice(1),ticket};
  if(verb==='!mend'&&words.length===1&&/^\d+$/.test(words[0])){
    const target=Number(words[0]);
    return target>=1&&target<=rules.SEATS?{kind:'mend',target,ticket}:null;
  }
  if(verb==='!filter'&&campaign==='zaun'&&service===rules.FIRST_BLEND&&words.length===1&&['upper','lower'].includes(words[0])){
    return {kind:'sale',ticket,route:words[0],recipe:[]};
  }
  const cert=words.at(-1)==='cert';
  if(cert){
    if(campaign!=='undermine'||service<rules.FIRST_BLEND)return null;
    words.pop();
  }
  if(verb!=='!brew'&&verb!=='!blend')return null;
  const route=verb==='!blend'?'blend':words.at(-1)==='back'?'back':'guild';
  if(route==='back')words.pop();
  if(cert&&route==='guild'||!quote(service,words,route,false))return null;
  return {kind:'sale',ticket,route,recipe:words,...(cert?{cert}:{})};
}
