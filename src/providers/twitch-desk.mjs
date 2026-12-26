import {WorkspaceError} from '../store.mjs';
import {integer,providerId,text} from './twitch-youtube-utils.mjs';

export const twitchDeskActions=['twitch.channel','twitch.categories','twitch.channel.update',
  'twitch.predictions','twitch.prediction.start','twitch.prediction.end','twitch.ads','twitch.ads.snooze'];

export function twitchDeskCapabilities(scopes,affiliated) {
  const actions=[];
  if(scopes.includes('channel:manage:broadcast')||scopes.includes('user:edit:broadcast')){
    actions.push('twitch.channel','twitch.categories','twitch.channel.update');
  }
  if(affiliated){
    const manage=scopes.includes('channel:manage:predictions');
    if(manage||scopes.includes('channel:read:predictions'))actions.push('twitch.predictions');
    if(manage)actions.push('twitch.prediction.start','twitch.prediction.end');
    if(scopes.includes('channel:read:ads')){
      actions.push('twitch.ads');
      if(scopes.includes('channel:manage:ads'))actions.push('twitch.ads.snooze');
    }
  }
  return actions;
}

const invalid=message=>{throw new WorkspaceError(422,message)};
const changed=()=>{throw new WorkspaceError(409,'Twitch data changed. Refresh it before confirming this action.')};
const missing=()=>{throw new WorkspaceError(502,'Twitch did not confirm the current state. Check your channel before retrying.')};
const safe=value=>typeof value==='string'?value.slice(0,200):'';
const digits=value=>typeof value==='string'&&/^\d{1,30}$/.test(value);
const number=value=>Number.isSafeInteger(+value)&&+value>=0?+value:0;
const list=result=>Array.isArray(result?.data)?result.data:missing();

export function twitchDeskParams(action,input){
  if(['twitch.channel','twitch.predictions','twitch.ads'].includes(action))return {};
  if(action==='twitch.categories')return {query:text(input.query,'a category search',100)};
  if(!digits(input.channelId))invalid('Refresh the connected broadcaster first.');
  const params={channelId:input.channelId};
  if(action==='twitch.channel.update'){
    if(input.title!==undefined)params.title=text(input.title,'a stream title',140);
    if(input.category!==undefined){
      if(!digits(input.category))invalid('Choose a Twitch category.');
      params.category=input.category;
    }
    if(!params.title&&!params.category)invalid('Change the stream title or select a category.');
  }else if(action==='twitch.prediction.start'){
    params.question=text(input.question,'a prediction question',45);
    if(!Array.isArray(input.options)||input.options.length<2||input.options.length>10)invalid('Enter 2 to 10 possible outcomes.');
    params.options=input.options.map(o=>text(o,'a prediction outcome',25));
    if(new Set(params.options.map(o=>o.toLowerCase())).size!==params.options.length)invalid('Use distinct outcomes.');
    params.seconds=integer(input.seconds,'prediction window in seconds',1,1800);
  }else if(action==='twitch.prediction.end'){
    params.id=providerId(input.id,'prediction');
    if(!['LOCKED','RESOLVED','CANCELED'].includes(input.status))invalid('Choose lock, resolve or cancel.');
    params.status=input.status;
    if(input.status==='RESOLVED')params.winner=providerId(input.winner,'winning outcome');
    else if(input.winner)invalid('Choose an outcome only when resolving a prediction.');
  }else if(action==='twitch.ads.snooze'){
    params.next=integer(input.next,'scheduled ad time',1,Number.MAX_SAFE_INTEGER);
  }else invalid('Choose a Twitch control.');
  return params;
}

// Return only the fields shown in the operator panel. Never relay a raw Helix response.
export async function executeTwitchDesk(action,input,state,request){
  const params=twitchDeskParams(action,input);
  const channelId=state.userId,channel={broadcaster_id:channelId};
  if(params.channelId&&params.channelId!==channelId)changed();
  const response=(message,data)=>({message,desk:{channelId,...data}});
  const loadChannel=async()=>{
    const row=list(await request('channels',channel)).find(c=>c.broadcaster_id===channelId);
    if(!row)missing();
    return {title:safe(row.title),category:safe(row.game_id),categoryName:safe(row.game_name)};
  };
  const readPrediction=result=>{
    const p=list(result)[0];
    if(!p)return null;
    if(p.broadcaster_id!==channelId||!Array.isArray(p.outcomes)||!p.id||!['ACTIVE','LOCKED','CANCELED','RESOLVED'].includes(p.status))missing();
    return {id:safe(p.id),status:p.status,question:safe(p.title),winner:safe(p.winning_outcome_id),
      outcomes:p.outcomes.slice(0,10).map(o=>({id:safe(o.id),label:safe(o.title),users:number(o.users),points:number(o.channel_points)}))};
  };
  const readAds=result=>{
    const a=list(result)[0];
    if(!a||a.snooze_count==null)missing();
    return {next:number(a.next_ad_at),available:number(a.snooze_count),refresh:number(a.snooze_refresh_at),duration:number(a.duration)};
  };
  switch(action){
    case 'twitch.channel':return response('Twitch channel refreshed.',{channel:await loadChannel()});
    case 'twitch.categories':{
      const categories=list(await request('search/categories',{query:params.query,first:15}))
        .filter(c=>digits(c.id)&&safe(c.name)).slice(0,15).map(c=>({id:c.id,name:safe(c.name)}));
      return response(categories.length?'Select a category to apply it.':'No matching Twitch categories.',{categories});
    }
    case 'twitch.channel.update':{
      await request('channels',channel,'PATCH',{...(params.title?{title:params.title}:{}),
        ...(params.category?{game_id:params.category}:{})},204);
      const current=await loadChannel();
      if((params.title&&current.title!==params.title)||(params.category&&current.category!==params.category))missing();
      return response('Twitch channel updated.',{channel:current});
    }
    case 'twitch.predictions':{
      const prediction=readPrediction(await request('predictions',{...channel,first:1}));
      return response(prediction?'Prediction refreshed.':'No recent Twitch prediction.',{prediction});
    }
    case 'twitch.prediction.start':{
      const prediction=readPrediction(await request('predictions',undefined,'POST',{...channel,title:params.question,
        prediction_window:params.seconds,outcomes:params.options.map(title=>({title}))},200));
      if(prediction?.status!=='ACTIVE')missing();
      return response('Twitch prediction opened.',{prediction});
    }
    case 'twitch.prediction.end':{
      const current=readPrediction(await request('predictions',{...channel,id:params.id}));
      if(!current||current.id!==params.id||!['ACTIVE','LOCKED'].includes(current.status)||
          (current.status==='LOCKED'&&params.status==='LOCKED')||
          (params.winner&&!current.outcomes.some(o=>o.id===params.winner)))changed();
      const prediction=readPrediction(await request('predictions',undefined,'PATCH',{...channel,id:params.id,
        status:params.status,...(params.winner?{winning_outcome_id:params.winner}:{})},200));
      if(!prediction||prediction.id!==params.id||prediction.status!==params.status||
          (params.winner&&params.winner!==prediction.winner))missing();
      return response('Twitch prediction '+prediction.status.toLowerCase()+'.',{prediction});
    }
    case 'twitch.ads':return response('Ad schedule refreshed.',{ads:readAds(await request('channels/ads',channel))});
    case 'twitch.ads.snooze':{
      const current=readAds(await request('channels/ads',channel));
      if(!current.available||current.next!==params.next)changed();
      const ads=readAds(await request('channels/ads/schedule/snooze',channel,'POST',undefined,200));
      return response('Twitch snoozed the next ad.',{ads});
    }
  }
}
