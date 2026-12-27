import {RULES as r,travel,edict,dusk,emit,title,address} from './borrowed-walls-rules.mjs';

export function parseOrder(text){
  if(typeof text!=='string')return null;
  const canonical=text.trim().toLowerCase().replace(/\s+/g,' ');
  if(!/^!(?:back (?:hart|fox|boar)|ride (?:keep|abbey|ford)|bribe|expose|pact (?:off|#?(?:0?[1-9]|[1-9][0-9])))$/.test(canonical))return null;
  const [kind,v]=canonical.slice(1).split(' ');
  const target=kind==='pact'&&v!=='off'?Number(v.replace('#','')):v;
  return {kind,target,canonical:'!'+kind+(target?' '+target:'')};
}

export function refusal(s,h,order){
  if(!order)return 'Use !ride ford, !back hart or !help.';
  if(!h||h.parked)return 'Join the council with !join.';
  if(s.ending)return 'The council has closed.';
  const {kind,target}=order;
  const left=dusk(s)-s.t;
  if(kind==='ride'){
    if(travel(s,h))return 'Your horse is still on the road.';
    if(target===h.site)return 'Already at '+title(target)+'.';
    if(left<r.rideMs)return 'Too late to arrive before dusk.';
    return null;
  }
  if(kind!=='expose'&&left<r.sealMs)return 'The clerk sealed oaths, pacts and bribes for today.';
  if(kind==='back'){
    if(target===h.house)return 'Already sworn to '+title(target)+'.';
    if(h.changed)return 'One change of oath per day.';
    if(h.intrigueAt)return 'Your intrigue seals today’s oath.';
    return null;
  }
  if(kind==='pact'){
    if(target==='off')return h.pact||h.offer?null:'No pact to break.';
    const ally=s.seats.get(target);
    if(!ally||ally.parked||ally===h)return 'Choose another active envoy by number.';
    if(ally.house!==h.house)return 'A pact needs two riders sworn to the same house.';
    if(h.pact||ally.pact)return 'Already pledged. Use !pact off first.';
    if(h.offer===target)return 'Waiting for #'+target+' to answer with !pact '+h.n+'.';
    return null;
  }
  if(h.intrigueAt)return 'Only one intrigue per day.';
  const audited=[...s.seats.values()].some(a=>a.exposing&&a.intrigueAt===h.site);
  if(audited)return 'The books are already open at '+title(h.site)+'.';
  if(edict(s,'sanctuary',h.site))return 'The sanctuary decree bars bribes here.';
  if(kind==='bribe'&&!h.coins)return 'Both coins are spent.';
  return null;
}

export function dissolve(s,h){
  if(h.pact)s.seats.get(h.pact).pact=null;
  h.pact=h.offer=null;
  for(const p of s.seats.values())if(p.offer===h.n)p.offer=null;
}

export function issue(s,n,order){
  const h=s.seats.get(n);
  const error=refusal(s,h,order);
  if(error)return {error};
  const {kind,target}=order;
  let type=kind,message;
  if(kind==='ride'){
    h.from=h.site;
    h.site=target;
    h.departAt=s.t;
    h.arriveAt=s.t+r.rideMs;
    message='riding to '+title(h.site)+' · 4s';
  }else if(kind==='back'){
    dissolve(s,h);
    h.house=target;
    h.changed=true;
    const cost=Number(s.day>h.joinDay&&h.points>0);
    h.points-=cost;
    message='now backs '+title(target)+(cost?' · -1 renown':'');
  }else if(kind==='bribe'){
    h.coins--;
    h.bribed=true;
    h.intrigueAt=h.site;
    message='bought influence for '+title(h.house)+' at '+title(h.site);
  }else if(kind==='expose'){
    h.exposing=true;
    h.intrigueAt=h.site;
    message='opened the books at '+title(h.site)+' · bribes void';
  }else if(target==='off'){
    dissolve(s,h);
    message='withdrew from the pact';
  }else{
    const ally=s.seats.get(target);
    if(ally.offer===n){
      dissolve(s,h);
      dissolve(s,ally);
      h.pact=target;
      ally.pact=n;
      message='allied with #'+address(target)+' · split up for +1 each';
    }else{
      h.offer=target;
      type='offer';
      message='offers #'+address(target)+' a pact · reply !pact '+n;
    }
  }
  h.pulseAt=s.t;
  emit(s,type,{n,house:h.house,site:h.site,...(target?{target}:{})});
  return {note:'#'+address(n)+' '+message};
}
