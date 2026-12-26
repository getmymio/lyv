import {html,row,rows,section,badge} from './ui.js';

const at=seconds=>seconds?new Date(seconds*1000).toLocaleString():'Unscheduled';

export function createTwitchDesk({button,request,prompt,render}){
  let owner='',data={};
  function reset(label=''){owner=label;data={}}
  function panel(provider){
    if(!provider?.label){reset();return ''}
    if(owner!==provider.label)reset(provider.label);
    const can=key=>provider.capabilities.includes('twitch.'+key);
    const {channel,categories,prediction:p,ads}=data;
    const buttons=[
      can('channel')?button('Refresh channel','twitch.channel'):'',
      can('categories')?button('Find category','twitch.categories'):'',
      can('predictions')?button('Refresh prediction','twitch.predictions'):'',
      can('ads')?button('Refresh ad schedule','twitch.ads'):''
    ].join('');
    const access=`<details data-live-detail="twitch-access"><summary>Twitch permissions</summary>
      <p class="helper">To change title or category, connect with channel:manage:broadcast. For eligible channels, use channel:read:predictions or channel:manage:predictions. Ads need channel:read:ads, plus channel:manage:ads for snooze.</p></details>`;
    let tools='';
    if(channel&&can('channel')){
      tools+=rows([row(`<strong>${html(channel.title)}</strong><p>${html(channel.categoryName||'No category')}</p>`,
        can('channel.update')?button('Edit title','twitch.title'):'')]);
    }
    if(categories?.length&&can('channel.update')){
      tools+=`<div><h3>Matching categories</h3>${rows(categories.map(c=>row(html(c.name),button('Choose','twitch.category',c.id))))}</div>`;
    }
    if(can('predictions')&&Object.hasOwn(data,'prediction')){
      const active=p&&['ACTIVE','LOCKED'].includes(p.status);
      const edit=can('prediction.end');
      tools+=`<div class="stack split-line">
        ${p?`<div class="item-copy"><strong>${html(p.question)}</strong> ${badge(p.status)}</div>
          ${rows(p.outcomes.map(o=>row(`<strong>${html(o.label)}</strong><p>${o.users} viewers · ${o.points} points</p>`,
          o.id===p.winner?badge('Winner','good'):active&&edit?button('Choose winner','twitch.winner',o.id):'')))}`:'<p>No recent prediction.</p>'}
        <div class="actions">
          ${active&&edit?((p.status==='ACTIVE'?button('Lock entries','twitch.lock'):'')+button('Cancel prediction','twitch.cancel')):''}
          ${!active&&can('prediction.start')?button('Start prediction','twitch.prediction.start'):''}
        </div></div>`;
    }
    if(ads&&can('ads')){
      tools+=rows([row(`<strong>Next ad · ${html(at(ads.next))}</strong><p>${ads.available} snoozes available · Refresh at ${html(at(ads.refresh))}</p>`,
        ads.next&&ads.available&&can('ads.snooze')?button('Snooze 5 min','twitch.ads.snooze'):'')]);
    }
    return section('Twitch channel',`<div class="stack"><div class="actions">${buttons}</div>${tools}${access}</div>`,
      {detail:buttons?'Refresh a section to see the latest Twitch data.':'Reconnect with the permissions for your channel controls.'});
  }
  async function send(operation,values={}){
    const current=owner;
    const result=await request({action:'provider',provider:'twitch',operation,...values});
    if(!result?.desk||current!==owner)return;
    if(data.channelId&&data.channelId!==result.desk.channelId)data={};
    Object.assign(data,result.desk);
    if(operation==='twitch.channel.update')delete data.categories;
    render();
  }
  async function handle(operation,target){
    const {channelId,channel,prediction:p,ads}=data;
    if(['twitch.channel','twitch.predictions','twitch.ads'].includes(operation))return send(operation);
    if(operation==='twitch.categories')return prompt({heading:'Find a Twitch category',text:'Search by game or category name.',
      fields:'<label>Search<input name="query" maxlength="100" required></label>',submit:'Search',
      run:({query})=>send(operation,{query})});
    if(operation==='twitch.title'&&channel)return prompt({heading:'Update stream title',text:owner+' · This changes the current Twitch channel.',
      fields:`<label>Title<input name="title" value="${html(channel.title)}" maxlength="140" required></label>`,
      submit:'Update on Twitch',run:({title})=>send('twitch.channel.update',{channelId,title})});
    if(operation==='twitch.category'){
      const category=data.categories?.find(c=>c.id===target);
      if(category)return prompt({heading:'Change Twitch category',text:owner+' · Set the category to '+category.name+'?',
        submit:'Apply category',run:()=>send('twitch.channel.update',{channelId,category:category.id})});
    }
    if(operation==='twitch.prediction.start')return prompt({heading:'Open Twitch prediction',
      text:owner+' · Viewers can spend Channel Points on the outcome.',
      fields:`<label>Question<input name="question" maxlength="45" required></label>
        <label>2–10 outcomes, one per line<textarea name="options" maxlength="260" required></textarea></label>
        <label>Seconds to enter<input type="number" name="seconds" min="1" max="1800" value="60" required></label>`,
      submit:'Open prediction',run:({question,options,seconds})=>send(operation,{channelId,question,
        options:options.split(/\r?\n/u).map(s=>s.trim()).filter(Boolean),seconds:Number(seconds)})});
    const status={'twitch.winner':'RESOLVED','twitch.lock':'LOCKED','twitch.cancel':'CANCELED'}[operation];
    if(p&&status){
      const outcome=p.outcomes.find(o=>o.id===target);
      if(status==='RESOLVED'&&!outcome)throw Error('Refresh the current prediction first.');
      const heading=outcome?'Confirm winner':status==='LOCKED'?'Lock entries':'Cancel prediction';
      const note=outcome?'Award Channel Points to '+outcome.label+'? This is final.':status==='LOCKED'?
        'Stop accepting new entries?':'Cancel this prediction and return Channel Points?';
      return prompt({heading,text:owner+' · '+p.question+' · '+note,submit:heading,
        run:()=>send('twitch.prediction.end',{channelId,id:p.id,status,winner:outcome?.id})});
    }
    if(operation==='twitch.ads.snooze'&&ads)return prompt({heading:'Snooze next ad',
      text:owner+' · Use one snooze to delay the ad scheduled for '+at(ads.next)+' by five minutes?',
      submit:'Snooze ad',run:()=>send(operation,{channelId,next:ads.next})});
    throw Error('Refresh Twitch channel details and try again.');
  }
  return {panel,handle};
}
