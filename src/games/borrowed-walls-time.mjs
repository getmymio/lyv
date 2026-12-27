import {RULES as r,address,calendar,closed,dusk,emit,estates,houses,tally} from './borrowed-walls-rules.mjs';
import {dissolve} from './borrowed-walls-orders.mjs';
import {settleDay} from './borrowed-walls-resolution.mjs';

export function open({random=Math.random,now=0}={}){
  const seed=Math.floor(random()*4294967296)>>>0;
  const days=calendar(seed);
  return {now,origin:null,t:0,seed,calendar:days,day:1,card:days[0].card,
    seats:new Map(),people:new Map(),crowns:tally(),totals:tally(),
    phase:'waiting',chronicle:[],events:[],eventId:0,ending:null,reason:'',
    mvp:null,honours:[],winner:null,locator:null,locate:0};
}
export function claim(s,key,now=s.now,returningN){
  advance(s,now);
  if(s.ending)return null;
  if(s.people.has(key))return s.seats.get(s.people.get(key));
  if(returningN!=null){
    const h=s.seats.get(returningN);
    if(!h?.parked)return null;
    s.people.set(key,h.n);
    h.parked=false;
    emit(s,'join',{n:h.n,house:h.house,site:h.site});
    return h;
  }
  if(closed(s))return null;
  if(s.origin===null){
    s.origin=s.now;
    s.phase='day';
    emit(s,'day',{site:s.card.site});
  }
  // Spread every nine arrivals equally across all house/estate combinations.
  const index=s.seats.size,n=index+1;
  const site=estates[(index+2*Math.floor(index/3))%3],house=houses[index%3];
  const h={n,address:address(n),joinDay:s.day,house,site,from:site,departAt:s.t,arriveAt:s.t,
    changed:false,parked:false,intrigueAt:null,bribed:false,exposing:false,
    coins:2,pact:null,offer:null,points:0,reward:0,pulseAt:null};
  s.seats.set(n,h);
  s.people.set(key,n);
  emit(s,'join',{n,site,house});
  return h;
}
export function park(s,key){
  const h=s.seats.get(s.people.get(key));
  if(!h||s.ending)return;
  // The court keeps payments and open records. Rejoining cannot rewind
  // an oath, an intrigue, time on the road, or the contents of a purse.
  dissolve(s,h);
  h.parked=true;
  if(s.locator?.n===h.n)s.locator=null;
  s.people.delete(key);
}

export function advance(s,now){
  s.now=Math.max(s.now,Math.floor(now));
  if(s.origin===null||s.ending)return null;
  const target=s.now-s.origin,previous=s.t,lastEvent=s.eventId;
  while(s.t<target){
    const end=dusk(s);
    let next=Math.min(target,end);
    for(const h of s.seats.values())if(h.arriveAt>s.t)next=Math.min(next,h.arriveAt);
    s.t=next;
    for(const h of s.seats.values())if(h.arriveAt===s.t){
      emit(s,'arrive',{n:h.n,house:h.house,site:h.site});
    }
    if(s.t===end){
      const result=settleDay(s);
      if(result)return result;
    }
  }
  if(s.locator?.until<=s.t)s.locator=null;
  if(s.eventId===lastEvent&&Math.floor(s.t/1000)===Math.floor(previous/1000))return null;
  const last=s.chronicle.at(-1);
  if(last&&last.day*r.dayMs>previous){
    return {note:'Day '+last.day+' · '+(last.winner?last.winner+' won a crown':'no crown awarded')+' · '+s.card.title};
  }
  return {};
}
