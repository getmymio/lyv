// Millwater uses elapsed simulation milliseconds throughout. Only the room clock
// may advance them. Public addresses are stable even when a ward is still growing.
export const rules=Object.freeze({
  maxOwners:99,wardCount:9,wardCapacity:11,firstPass:10,
  duration:360000,preview:30000,survey:120000,fallback:90000,freeze:240000,peak:300000,
  inspections:Object.freeze([345000,360000]),service:1000,grace:45000,
  openCredits:2,grant:1,grantEvery:30000,walletCap:8,dividend:1,dividendEvery:90000,
  firstJob:10000,job:15000,buildCost:2,loftCost:2,terraceCost:3,upgradeCost:3,fitCost:3,
  spanCost:2,clockCost:2,brickDiscount:1,brickCap:3,brickYield:1,brickSpanBonus:1,
  output:3,upgradeMultiplier:2,siteBonus:1,ownersPerSpan:3,exportLimit:2,
  peakLoad:1,clockLoad:1,marksHome:2,marksSupply:1,marksSpan:2,marksBrick:1,clockHonour:1,
  bondFrom:90000,bondUntil:180000,repay:Object.freeze([210000,270000]),rescue:315000,
  eventCap:32
});
export const services=Object.freeze(['bread','power','access']);
export const basicModes=Object.freeze({mill:'bread',works:'power',depot:'access',kiln:'bricks'});
export const businesses=Object.keys(basicModes);

export function position(n){
  const last=rules.wardCount*rules.firstPass;
  return n<=last ? {index:Math.floor((n-1)/rules.firstPass),lot:(n-1)%rules.firstPass+1} :
    {index:n-last-1,lot:rules.wardCapacity};
}
export function address(n){
  if(!Number.isInteger(n)||n<1||n>rules.maxOwners)throw new RangeError('No such Millwater plot');
  const {index,lot}=position(n);
  return String.fromCharCode(65+index)+lot;
}

export function event(s,n,kind,text){
  s.events.push({t:s.t,n,kind,text});
  if(s.events.length>rules.eventCap)s.events.shift();
}
export const seat=(s,p)=>p&&s.seats.get(s.people.get(p.key));
export const label=w=>w.address+' · '+(w.eliminated?'Municipal':w.business||'Cottage');
export function credit(w,category,value,t){
  if(!w||w.eliminated)return;
  w.firstMark[category]??=t;
  w.marks+=value;
  w.honours[category]+=value;
}
