import {clearZone,showMs,period} from './boss-rules.mjs';

// A reservation belongs to both signers. Each roster still owns its original slots
// until the earlier one actually fires. Cancelling cannot manufacture a new slot.
function release(s,pair){
  s.pairs.delete(pair.loader);
  s.pairs.delete(pair.flyer);
}
export function cancel(s,n){
  const pair=s.pairs.get(n);
  if(pair?.launched)return {error:'Already in flight.'};
  if(pair)release(s,pair);
  else if(!s.offers.delete(n))return {error:'No active offer or team launch.'};
  return {note:'#'+n+' withdrew from the team launch.'};
}
export function available(s,n){
  const p=s.seats.get(n);
  const reserved=s.roster.some(slot=>slot.n===n)?1:0;
  return p?.active&&p.remaining>reserved&&!s.pairs.has(n)&&s.nextRoster<showMs;
}
export function offer(s,n){
  if(!available(s,n))return {error:'No free team launch. Try !again to renew.'};
  if(s.offers.get(n)>s.t)return {error:'Your offer is already open.'};
  s.offers.set(n,s.t+20000);
  return {note:'Volunteer #'+n+' · !fire '+n};
}
export function pair(s,loader,flyer){
  if(loader===flyer||!available(s,loader)||!available(s,flyer)||!(s.offers.get(flyer)>s.t))
    return {error:'Choose another free volunteer with an open offer.'};
  const defer=s.nextRoster%period&&(!s.volley.has(flyer)||!s.volley.has(loader));
  const boundary=defer?Math.ceil(s.nextRoster/period)*period:s.nextRoster;
  if(boundary>=showMs)return {error:'No circuit left for this pair.'};
  const reservation={flyer,loader,boundary,at:null,launched:false};
  s.offers.delete(flyer);
  s.offers.delete(loader);
  s.pairs.set(flyer,reservation);
  s.pairs.set(loader,reservation);
  return {note:'#'+loader+' will launch #'+flyer+' on the next circuit.'};
}
export function reserve(s,roster){
  const times=new Map(roster.map(slot=>[slot.n,slot.at]));
  for(const team of new Set(s.pairs.values())){
    if(team.boundary!==s.t)continue;
    if(!times.has(team.flyer)||!times.has(team.loader))release(s,team);
    else team.at=Math.min(times.get(team.loader),times.get(team.flyer));
  }
}

function makeNet(s,maker){
  for(const {n,at} of s.roster){
    const p=s.seats.get(n),pair=s.pairs.get(n);
    if(!p.active||p.net||(pair?.at!=null&&pair.at<=at))continue;
    p.net=maker.n;
    return p.n;
  }
  if(maker.net)return null;
  maker.net=maker.n;
  return maker.n;
}
function rescue(s,p,event){
  const maker=s.seats.get(p.net);
  p.net=null;
  event.save=maker.n;
  if(maker===p)return;
  maker.saves++;
  // Settlements are ordered by release, so retaining the first tie is stable.
  if(maker.saves>(s.awards.rescue?.saves??0))s.awards.rescue={n:maker.n,saves:maker.saves};
}
function ring(s,event){
  event.ring=true;
  clearZone(s.guard,event.zone);
  s.rings++;
  if(s.rings===3){
    s.awards.decisive=event;
    return;
  }
  s.floor=event.zone;
  for(const seat of s.seats.values())seat.ticket=seat.active;
}
function describe(event){
  if(event.reason==='closed')return 'Bell already rung';
  if(event.ring)return 'Rang '+event.zone+'!';
  if(event.applied)return event.zone+' +'+Number(event.applied.toFixed(3));
  if(event.out)return 'Ring-out';
  if(event.fatal)return 'KO · back next launch';
  if(event.save)return 'Saved by #'+event.save;
  return event.loader?'Padded landing':'Blocked';
}

export function land(s,shot){
  const p=s.seats.get(shot.n),loader=s.seats.get(shot.loader);
  const event={...shot,at:s.t,applied:0,ring:false,save:null,out:false,fatal:false,protected:null};
  const left=3-s.bells[shot.zone];
  if(left<=0)event.reason='closed';
  else if(shot.value>0){
    const raw=shot.value*(shot.weight??1)/shot.N;
    event.applied=raw>=left-1e-9?left:raw;
    s.bells[shot.zone]+=event.applied;
    if(loader){
      loader.assists++;
      loader.credit+=event.applied/2;
    }
    p.credit+=event.applied/(loader?2:1);
    if(shot.body==='spring')event.protected=makeNet(s,p);
    if(['rubber','hook','fuse'].includes(shot.reason)&&event.applied>(s.awards.reversal?.applied??0)+1e-9)
      s.awards.reversal=event;
    if(event.applied===left)ring(s,event);
  }else{
    s.lastBlock=event;
    if(!loader){
      if(p.net)rescue(s,p,event);
      else if(shot.final||shot.contact){
        // One unprotected stop kills the launched minion. Until the last
        // bell, its owner can still queue orders for the replacement.
        event.fatal=true;
        s.kos++;
        p.deaths++;
        p.respawnAt=shot.final?null:s.t+650;
        if(shot.final)p.eliminated=event.out=true;
      }
    }
  }
  if(loader){
    const team=s.pairs.get(p.n);
    if(team?.launched)release(s,team);
    loader.last=event.applied?'Assisted #'+p.n:'Loaded #'+p.n;
  }
  p.last=describe(event);
  for(const actor of loader?[p,loader]:[p]){
    if(actor.eliminated||!actor.remaining){
      actor.active=false;
      cancel(s,actor.n);
    }
  }
  s.events.push(event);
  if(s.events.length>24)s.events.shift();
  return event;
}
