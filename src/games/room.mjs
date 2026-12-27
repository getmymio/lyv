import {createLiveClock,actionMs} from './live-time.mjs';
import {climbBulletin} from './climb-survival.mjs';
import {league} from './league.mjs';
import {createResults,honor,advanceResults} from './league-results.mjs';
import {leagueBulletin} from './league-radio.mjs';
import {winterBulletin} from './winter-radio.mjs';
import {tower,towerBulletin} from './tower.mjs';
import {lastshop,shopBulletin} from './last-shop.mjs';
import {seal,sealBulletin} from './seal.mjs';
import {cardFor as corkCard,rules as corkRules} from './cork-rules.mjs';
import {cork,corkBulletin} from './cork.mjs';
import {aisle,aisleBulletin} from './aisle.mjs';
import {millwater,millwaterBulletin} from './millwater.mjs';
import {walls,wallsBulletin} from './borrowed-walls.mjs';
import {ferry,ferryBulletin} from './ferry-hungry.mjs';
import {boss,bossBulletin} from './boss.mjs';
import {maxHeldKeys} from './boss-fight.mjs';
import {champions} from '../../public/games/boss-champions.js';
import {wagons,wagonsBulletin} from './wagons.mjs';
import {randomUUID} from 'node:crypto';
import {existsSync, readFileSync, mkdirSync, writeFileSync, renameSync, unlinkSync} from 'node:fs';
import {hasGameAudio,songFile} from '../../public/games/game-sounds.js';
import {gameTracks} from '../../public/games/game-tracks.js';
import {practiceNames} from '../../public/games/practice.js';
import {dirname} from 'node:path';
import {activeSettlements as settlements} from './settlements.mjs';
import {games as conflicts} from './conflicts.mjs';
import {games as journeys} from './journeys.mjs';
import {games as legends} from './legends.mjs';
import {streamopoly} from './streamopoly.mjs';
import {games as boards} from './boards.mjs';
import {games as mysteries} from './mysteries.mjs';
export const games={...settlements,...conflicts,rift:league,...journeys,...legends,...boards,estate:streamopoly,...mysteries,tower,lastshop,seal,cork,aisle,wagons,boss,millwater,'borrowed-walls':walls,'ferry-hungry':ferry};
export const publishedGames=Object.freeze(['dungeon','climber','farm','village','rift','estate','tower','lastshop','seal','cork','aisle','wagons','boss','millwater','borrowed-walls','ferry-hungry']);
import {playerStats,playerChoices} from './player-stats.mjs';

const requireThat = (test,message,status=409) => {
  if (!test) throw Object.assign(new Error(message),{status});
};
const fold = text => text.trim().toLowerCase().replace(/\s+/g,' ');
const publicNumber=(s,p)=>s.game.publicNumber?.(s.state,p)??Number(p.key);
const blank = () => ({legacy:{},plays:0,wins:0,best:0});
const defaultMix={music:45,effects:65,output:'landscape'};
function cleanMix(value){
  const {music,effects,output,song}=value??{};
  if(![music,effects].every(n=>Number.isInteger(n)&&n>=0&&n<=100)||
    !['landscape','portrait','desk','off'].includes(output))return null;
  return {music,effects,output,song};
}

// The broadcast, game state and player panel share one public label per seat.
// Leave any tighter visual abbreviation to the renderer.
function seatLabel(s,seat,name='') {
  const fallback='Player '+seat;
  if(s.anonymous)return fallback;
  const clean=name.normalize('NFC').replace(/[^\p{L}\p{M}\p{N} ._-]|\p{Default_Ignorable_Code_Point}/gu,'')
    .replace(/^[\p{M} ]+/u,'').replace(/ +/g,' ');
  const limit=25,chars=Array.from(clean).slice(0,limit);
  const label=chars.join('').trimEnd();
  if(!label)return fallback;
  const lower=label.toLowerCase();
  const taken=/^player \d+$/.test(lower)||[...s.players.values()].some(p=>p.label.toLowerCase()===lower);
  if(!taken)return label;
  const suffix='#'+seat;
  return chars.slice(0,limit-suffix.length).join('').trimEnd()+suffix;
}

// Only shared milestones and audio settings persist. Never write chat, rolls, roles or player IDs.
function records(file,registry) {
  const data = new Map();
  let warning = '', writable = true;
  if (file) try {
    const saved = JSON.parse(readFileSync(file,'utf8'));
    if (saved.version!==1) throw Error();
    for (const id of Object.keys(registry)) {
      const r=saved.entries[id];
      if (!r) continue;
      if (!r.legacy || typeof r.legacy!=='object' || ![r.plays,r.wins,r.best].every(n=>Number.isSafeInteger(n)&&n>=0)) throw Error();
      data.set(id,r);
    }
  } catch (error) {
    if (error.code!=='ENOENT') {
      warning='Game records could not be read. Playing in memory without overwriting the save.';
      writable=false;
      data.clear();
    }
  }
  return {
    get:id=>data.get(id)??blank(),
    warning:()=>warning,
    save(id,value) {
      data.set(id,value);
      if (!file || !writable) return;
      const tmp=file+'.'+randomUUID()+'.tmp';
      try {
        mkdirSync(dirname(file),{recursive:true});
        writeFileSync(tmp,JSON.stringify({version:1,entries:Object.fromEntries(data)}),{flag:'wx'});
        renameSync(tmp,file);
        warning='';
      } catch {
        try { unlinkSync(tmp); } catch {}
        warning='Progress is in memory. Check disk space and local folder permissions.';
      }
    },
  };
}

export function createGameRoom({clock=Date.now,random=Math.random,file,live=false,post,onAccess,onLeave,onPair,
  registry=games,lineup=Object.keys(registry)}={}) {
  const book=records(file,registry);
  const available=new Set(lineup.filter(id=>Object.hasOwn(registry,id)));
  // Keep the original 1-based song numbers if a partial install is missing a file.
  const tracks=new Map();
  for(const id of [...available].filter(hasGameAudio)){
    tracks.set(id,gameTracks[id].map((_,i)=>i+1).filter(n=>
      existsSync(new URL('../../public/games/music/'+songFile(id,n),import.meta.url))));
  }
  function audio(id,output=false){
    const songs=tracks.get(id);
    if(!songs)return {};
    const mix=cleanMix(book.get(id).mix)??defaultMix;
    const song=songs.includes(mix.song)?mix.song:songs[0]??1;
    return {mix:{...mix,song,track:songs.length>0,...(output?{}:{songs})}};
  }
  function setMix(id,value){
    const mix=cleanMix(value);
    requireThat(hasGameAudio(id)&&mix,'Choose an audio output and levels from 0 to 100.',422);
    // Older controllers only send levels and output, leaving the selected song intact.
    if(mix.song===undefined)mix.song=audio(id).mix.song;
    const songs=tracks.get(id);
    requireThat(songs.length?songs.includes(mix.song):mix.song===1,'Choose an available music track.',422);
    book.save(id,{...book.get(id),mix});
  }
  let revision=0, session=null, lastReply=-Infinity, botWarning='';
  let nextCorkTicket=41;
  let nextAisleTicket=41;
  let nextWagonTicket=1;
  const corkMarkets=['europe','undermine','zaun'];
  function previewGames() {
    return Object.fromEntries([...available].map(id=>{
      const game=registry[id];
      const ctx={realtime:!!game.realtime,random:()=>0.42,legacy:structuredClone(book.get(id).legacy),now:0,turn:0,leading:null,animating:false};
      const extra={};
      if(game===wagons)ctx.ticketBase=nextWagonTicket;
      if(game===cork){
        ctx.ticketBase=nextCorkTicket;
        extra.windows={normal:corkRules.WINDOW_MS,relaxed:corkRules.RELAXED_MS};
        extra.markets=Object.fromEntries(corkMarkets.map(campaign=>{
          const {guest,request,jobs}=corkCard(1,campaign);
          return [campaign,{campaign,guest,request,jobs}];
        }));
      }
      const {scene,choices,prompt,hint,seconds,stats,actions=[]}=game.view(game.create(ctx),ctx);
      return [id,{...extra,realtime:!!game.realtime,scene,choices,prompt,hint,seconds,stats,actions,individual:!!game.individual,...audio(id)}];
    }));
  }
  const active=()=>session && ['open','paused'].includes(session.phase);
  function log(message) {
    session.events.unshift(message);
    session.events.length=Math.min(session.events.length,6);
    revision++;
  }
  function ballot() {
    const totals=new Map();
    for (const cmd of session.votes.values()) totals.set(cmd,(totals.get(cmd)??0)+1);
    const counts=Array.from(totals,([cmd,n])=>({cmd,n})).sort((a,b)=>b.n-a.n);
    const tied=counts.filter(x=>x.n===counts[0].n).map(x=>x.cmd);
    const {game,state}=session;
    let leading=tied[0]??null;
    if (tied.length>1) {
      const preferred=game.tie?.(state,tied)??session.preference;
      leading=tied.includes(preferred)?preferred:tied[0];
    }
    return {counts,leading,tied:tied.length>1};
  }
  function context(player=null) {
    return {now:session.timer?.time()??session.paused??clock(),random,legacy:book.get(session.id).legacy,player,
      hasPartner:seat=>[...session.players.values()].some(p=>p.key!==seat&&(Number(p.key)-Number(seat))%25===0),
      players:session.players.size,turn:session.turn,leading:ballot().leading,animating:!!session.unlock};
  }
  function view() {
    const v=session.game.view(session.state,context());
    session.preference=v.tie??v.choices[0]?.cmd;
    return v;
  }
  function start(options) {
    const {id,pace='normal',anonymous=false,visible=true,bot=false}=options;
    requireThat(!session,'Clear the current game before starting a new one.');
    requireThat(available.has(id) && ['normal','relaxed','manual'].includes(pace) &&
      [anonymous,visible,bot].every(v=>typeof v==='boolean') && (!bot||live),'Select a game and valid round settings.',422);
    const now=clock();
    const game=registry[id];
    if(game===boss&&options.champion!==undefined)
      requireThat(champions.some(c=>c.id===options.champion),'Choose an available champion.',422);
    if(game===aisle&&options.stakes!==undefined)
      requireThat(['crew','high'].includes(options.stakes),'Select Crew or High Stakes.',422);
    if(game===millwater&&options.stakes!==undefined)
      requireThat(['crew','charter'].includes(options.stakes),'Select Cooperative or Charter.',422);
    if(game===wagons&&options.stakes!==undefined)
      requireThat(['crew','high'].includes(options.stakes),'Select Cooperative or Lantern Hunt.',422);
    const campaign=game===seal||game===cork?(options.campaign??'europe'):undefined;
    if(game===seal)requireThat(['europe','ironforge','demacia'].includes(campaign),'Choose an available campaign.',422);
    if(game===cork)requireThat(corkMarkets.includes(campaign),'Choose an available campaign.',422);
    if(options.mix!==undefined)setMix(id,options.mix);
    const timer=game.realtime?createLiveClock(clock):null;
    const round=randomUUID();
    const ordered=game===boss||game===millwater||game===walls||game===ferry;
    const speed=ordered?'normal':(game===cork||game===aisle||game===wagons)&&pace==='manual'?'normal':pace;
    const ticketBase=game===cork?nextCorkTicket:game===aisle?nextAisleTicket:game===wagons?nextWagonTicket:undefined;
    const state=game.create({campaign,round,pace:speed,ticketBase,
      ...(game===boss?{champion:options.champion}:{}),
      ...(game===aisle||game===wagons||game===millwater?{stakes:options.stakes??'crew'}:{}),
      realtime:!!timer,random,legacy:structuredClone(book.get(id).legacy),now:timer?0:now,turn:0,leading:null,animating:false});
    if(game===cork)nextCorkTicket+=12;
    if(game===aisle)nextAisleTicket+=3;
    if(game===wagons)nextWagonTicket+=3;
    botWarning='';
    session={game,id,state,timer,phase:'open',round,turn:0,started:now,opened:now,anonymous,visible,bot,pace:speed,
      events:[],history:[],returning:new Map(),players:new Map(),votes:new Map(),seen:new Set(),serial:0,score:0,note:'',end:null,
      paused:null,deadline:0,unlock:0,preference:null,help:null,waiting:new Map(),lastMover:null};
    if(ordered)session.orderAt=new Map();
    view();
    revision++;
  }
  function remember(s,note) {
    s.history.unshift(note);
    if(s.history.length>4) s.history.pop();
    log(note);
  }
  function award(s,result){
    for(const {key,points} of result.awards??[]){
      const recipient=[...s.players.values()].find(p=>p.key===key);
      if(recipient && Number.isInteger(points) && points>0) recipient.score+=points;
    }
  }
  function finishLeague(s) {
    if(s.id!=='rift'||!s.players.size||s.results)return;
    const {scene}=view();
    if(!scene.league)return;
    s.results=createResults(scene,Array.from(s.players.values(),p=>({number:Number(p.key),label:p.label})));
    s.honorVotes=new Map();
    s.finished=clock();
  }
  function settle(s,result) {
    if(result.end) {
      s.end=result.end;
      s.phase='ended';
      s.waiting.clear();
      s.votes.clear();s.help=null;s.deadline=0;
      if(result.winners)s.winners=new Set(result.winners);
      finishLeague(s);
    }
    if (result.legacy || result.end) {
      const rec=book.get(s.id);
      book.save(s.id,{...rec,legacy:result.legacy??rec.legacy,plays:rec.plays+Number(!!result.end),
        wins:rec.wins+Number(result.end==='won'),best:Math.max(rec.best,s.score)});
    }
  }
  function apply(cmd,player,resolution,inFlight=false) {
    const s=session;
    const voters=resolution ? [...s.votes.keys()].filter(key=>s.votes.get(key)===cmd) : [];
    const ctx=context(player);
    if(s.game.individual) ctx.responses=[...s.votes].map(([id,cmd])=>({player:s.players.get(id),cmd}));
    ctx.inFlight=inFlight;
    const result=s.game.act(s.state,cmd,ctx);
    if (result.error) {
      if (resolution) { s.votes.clear(); s.deadline=0; }
      log(result.error);
      return;
    }
    const points=Math.max(0,Math.trunc(result.points??0));
    s.score+=points;
    if (resolution) {
      if(!s.game.individual) for (const key of voters) s.players.get(key).score+=points;
      s.votes.clear();
      s.deadline=0;
    } else {player.score+=points; player.moves++;}
    award(s,result);
    s.turn++;
    const now=clock();
    s.help=null;
    s.lastMover=player.key;
    s.focus=Number(player.key);
    s.unlock=Math.max(s.unlock,result.delay ? now+Math.round(result.delay*1000) : 0);
    s.opened=s.game.queueMoves?now:s.unlock||now;
    s.note=(resolution&&!s.game.individual?(resolution.tied?'Tie · ':'')+cmd+' · ':'')+result.note;
    remember(s,s.note);
    if(s.game.canMove){
      for(const key of s.waiting.keys()) if(!s.game.canMove(s.state,s.players.get(key))) s.waiting.delete(key);
    }
    settle(s,result);
    view();
  }
  // An instant action is a completed transaction. Never populate the ballot,
  // set a global animation lock or move the acceptance window for other seats.
  function projectScores(s){
    if(!s.game.scoreView)return;
    const {best,byKey}=s.game.scoreView(s.state);
    s.score=best;
    for(const p of s.players.values())p.score=byKey.get(p.key)??0;
  }
  function publish(s,result,player){
    if(s.game.scoreView)projectScores(s);
    else{
      const points=Math.max(0,Math.trunc(result.points??0));
      s.score+=points;
      if(player&&!result.awards)player.score+=points;
      award(s,result);
    }
    if(result.note){
      s.note=result.note;
      remember(s,s.note);
    }else revision++;
    settle(s,result);
    if(s.bulletin)reportMatch(s);
  }
  function reject(s,player,message){
    // A bad order may show a short reason at the owner's stove. Repeated
    // failures must not start a cooldown or flood the broadcast with updates.
    if(s.game===ferry&&!ferry.reject(s.state,player,message))return;
    log(message);
  }
  function immediate(s,identity,player,cmd,personal){
    // Reuse the timestamp tick() already processed, even if a clock
    // boundary occurs while validating a long list of legal actions.
    const ctx={...context(player),now:s.state.now};
    const result=personal?s.game.personal(s.state,cmd,ctx):s.game.act(s.state,cmd,ctx);
    if(!result||result.error){reject(s,player,result?.error||'Choose an available action.');return;}
    s.timer.commit(identity,ctx.now);
    player.at=clock();
    if(personal)player.support=(player.support||0)+1;
    else player.moves++;
    s.turn++;
    s.focus=publicNumber(s,player);
    if(s.game===walls)s.state.locator=null;
    if(!s.help?.requestedBy||s.help.requestedBy===player.key)s.help=null;
    publish(s,result,player);
  }
  function resolve() {
    const result=ballot();
    requireThat(result.leading,'Wait for a vote before resolving the turn.');
    const [first]=[...session.votes].find(([,v])=>v===result.leading);
    apply(result.leading,session.players.get(first),result);
  }
  // Simulated chatters use the same parser, seat limits, scoring and queue as
  // ordinary rehearsal chat. They never request panel codes or post messages.
  function rehearse(s,objects=false,sizeHint=20) {
    const submit=(name,text)=>receive({name,text,provider:'rehearsal-crowd',at:clock()});
    if(!s.extras) {
      const target=[20,50,80].includes(sizeHint)||(sizeHint===120&&s.game===streamopoly)||
        (sizeHint===99&&s.game.capacity===99)?sizeHint:20;
      requireThat(s.players.size<target,'The room already has a full rehearsal crowd.');
      const size=Math.min(target,s.game.capacity??target)-s.players.size;
      const names=s.game.capacity===99?
        ['m0thbyte','lurkMode','ggBeans','CritKit','AFKpenguin','ByteBandit','voidjam','nightOwl','soupTV','respawnPls']:
        ['Pine','Sage','Ember','Finch','Hazel','Birch','Echo','Ivy','Rain','Luna'];
      s.extras=Array.from({length:size},(_,i)=>names[i%names.length]+(1+Math.floor(i/names.length)));
      s.cursor=0;
      for(const name of s.extras) submit(name,'!join');
      return;
    }
    const timed=view().seconds;
    const count=objects||timed||s.timer||s.game.queueMoves?s.extras.length:Math.min(4,s.extras.length);
    for(let i=0;i<count && s.phase==='open';i++){
      const n=s.cursor++%s.extras.length,name=s.extras[n];
      const player=s.players.get(JSON.stringify(['rehearsal-crowd','',name.toLowerCase()]));
      if(!player||s.game.canMove?.(s.state,player)===false)continue;
      // Multi-step jobs need the same route advice as the player's panel.
      const next=!objects&&s.game.next?.(s.state,player);
      if(next){submit(name,next.cmd);continue;}
      if((s.game===walls||s.game===ferry)&&!objects)continue;
      const v=view();
      const legal=playerChoices(s,player,v);
      if(!legal.length)continue;
      if(objects) {
        const options=legal.filter(a=>s.game.interactions.some(cmd=>cmd===a.cmd||cmd.split(' ')[0]===a.cmd.split(' ')[0]));
        if(options.length) submit(name,options[n%options.length].cmd);
        continue;
      }
      const main=legal.filter(a=>v.choices.some(b=>a.cmd===b.cmd));
      const picks=main.length?main:legal;
      submit(name,picks[Math.floor(random()*picks.length)].cmd);
    }
  }
  function tick() {
    const s=session;
    if (!s || s.phase==='paused') return revision;
    const now=clock();
    if(s.results){
      const open=s.results.left>0;
      if(advanceResults(s.results,now-s.finished))revision++;
      if(open&&!s.results.left&&s.bulletin&&now-lastReply>=20000){
        const m=s.results.rows.find(r=>r.n===s.results.mvp);
        if(m)sendTip(s,'Match MVP · '+m.label+' · '+m.kda.toFixed(2)+' KDA · '+m.honors+' honor'+(m.honors===1?'':'s')+'.');
      }
    }
    // A late help request may have used the bot slot just before departure.
    if((s.game===millwater||s.game===walls||s.game===ferry&&s.end)&&s.bulletin&&s.state.ending&&!s.reports.has('end'))reportMatch(s);
    if (s.help && now>=s.help.until) { s.help=null; revision++; }
    if (s.timer && s.phase==='open') {
      const result=s.game.tick?.(s.state,context());
      if(result)publish(s,result);
    }
    if (s.unlock && now>=s.unlock) {
      s.unlock=0;
      revision++;
    }
    // Map iteration preserves the first arrival when someone edits a move.
    // A resolved move may remove later entries (knockouts) or end the game.
    if (s.phase==='open' && !s.unlock && s.waiting.size) {
      const limit=s.game.batchSize?.(s.players.size)??1;
      let count=0;
      for(const [key,cmd] of s.waiting){
        s.waiting.delete(key);
        const player=s.players.get(key);
        if(!player || s.game.canMove?.(s.state,player)===false) continue;
        apply(cmd,player,null,count>0);
        if(++count>=limit || s.phase!=='open') break;
      }
    }
    if (s.phase==='open' && s.deadline && now>=s.deadline) resolve();
    return revision;
  }
  function handleBoss(s,cmd,name){
    const key='giant',at=s.state.now;
    if(s.timer.remaining(key,at))return 'Wait 0.8 seconds before the next boss action.';
    const result=s.game.commandBoss(s.state,cmd);
    if(!result||result.error)return result?.error||'Invalid boss action.';
    s.state.giantName=s.anonymous?'Boss':seatLabel(s,0,name);
    s.timer.commit(key,at);
    publish(s,result,null);
    return null;
  }
  function control(options) {
    tick();
    const s=session, action=options?.action;
    if (action==='start') return start(options);
    requireThat(s && (!options?.round || options.round===s.round),'The game changed. Refresh the controls.');
    const now=clock();
    if((action==='crowd'||action==='interact') && !live){
      requireThat(s.phase==='open'&&!s.unlock&&s.turn===options.turn,'Wait for the next open turn.');
      if(action==='interact')requireThat(s.extras&&s.game.interactions?.length,'Fill the crowd before assigning jobs.');
      return rehearse(s,action==='interact',options.size);
    }
    if(action==='bossInput'){
      requireThat(s.game===boss&&s.phase==='open'&&options.round===s.round,'Focus the current boss fight.');
      const {held,press=null}=options;
      requireThat(Array.isArray(held)&&held.length<=maxHeldKeys&&new Set(held).size===held.length&&
        (press===null||held.includes(press)),'Invalid fighting input.',422);
      const result=boss.keyboard(s.state,{held,press,activate:options.activate===true});
      requireThat(!result.error,result.error,422);
      return ++revision;
    }
    if(action==='practiceBoss'){
      requireThat(!live&&s.game===boss&&s.phase==='open'&&options.round===s.round,'Practice controls require an open rehearsal.');
      const error=handleBoss(s,options.cmd,'Practice boss');
      requireThat(!error,error,422);
      return revision;
    }
    if(action==='mix'){
      requireThat(options.round===s.round,'The game changed. Refresh the controls.');
      setMix(s.id,options.mix);
    } else if (action==='pause' && s.phase==='open') {
      if(s.game===boss)boss.keyboard(s.state,null);
      s.timer?.pause();
      s.paused=now;
      s.phase='paused';
    } else if (action==='resume' && s.phase==='paused') {
      s.timer?.resume();
      const elapsed=now-s.paused;
      if (s.deadline) s.deadline+=elapsed;
      if (s.unlock) s.unlock+=elapsed;
      if (s.help) s.help.until+=elapsed;
      s.opened=s.game.queueMoves ? now : Math.max(now,s.unlock);
      s.paused=null;
      s.phase='open';
    } else if(action==='host'&&s.phase==='open'&&s.game.host){
      requireThat(!s.unlock && !s.votes.size && options.turn===s.turn,'Set the host move before chat locks in this turn.');
      requireThat(view().hostChoices?.some(c=>c.cmd===options.cmd),'That host move is unavailable.',422);
      const result=s.game.host(s.state,options.cmd,context());
      requireThat(result&&!result.error,result?.error||'Host move unavailable.');
      s.note=result.note;
      remember(s,s.note);
    } else if (action==='resolve' && s.phase==='open') {
      requireThat(options.turn==null || options.turn===s.turn,'That decision has already closed.');
      return resolve();
    } else if (action==='finish' && active()) {
      s.phase='ended';
      s.paused=null; s.unlock=0; s.deadline=0; s.votes.clear();
      s.waiting.clear(); s.help=null;
      if(s.game===boss)boss.keyboard(s.state,null);
      if(s.game===ferry)ferry.stop(s.state);
      s.note=s.game===ferry?'Shift stopped':'Round closed by the host.';
      finishLeague(s);
    } else if (action==='visibility' && typeof options.visible==='boolean') {
      s.visible=options.visible;
    } else if (action==='clear' && s.phase==='ended') {
      session=null;
    } else throw Object.assign(new Error('That control is unavailable in this phase.'),{status:409});
    revision++;
  }
  function claims(message) {
    if (typeof message?.text!=='string') return false;
    const verb=fold(message.text).split(' ')[0];
    if(!active())return verb==='!honor'&&!!session?.results?.left&&
      clock()-session.finished<session.results.seconds*1000;
    return verb.startsWith('!') && (['!game','!score','!leave','!join','!password','!link'].includes(verb) ||
      session.game.bossVerbs?.includes(verb.slice(1)) || session.game.verbs.includes(verb.slice(1)) || session.game.personalVerbs?.includes(verb.slice(1))===true);
  }
  function sendTip(s,tip){
    lastReply=clock();
    Promise.resolve().then(()=>session===s&&s.bot&&post(('Lyv! · '+tip).slice(0,450))).catch(()=>{
      if(session===s){
        botWarning='Twitch could not send game help. Check chat write access in Live desk.';
        revision++;
      }
    });
  }
  function reportMatch(s){
    if(clock()-lastReply<20000)return;
    const entry=s.bulletin(view().scene,s.end,s.reports);
    if(entry){
      s.reports.add(entry.id);
      sendTip(s,entry.text);
    }
  }
  function help(msg,player,text,reply) {
    if(player && (text==='!score'||reply) && !(session.game===cork&&text==='!me')) session.focus=publicNumber(session,player);
    if(player&&(session.game===aisle||session.game===wagons||session.game===boss||session.game===millwater)&&text==='!me')session.state.locate=(session.state.locate??0)+1;
    const s=session, v=view();
    const tip=reply??(text==='!score' ? (player ? '#'+player.key+' '+(player.named?player.label:'Player '+player.key)+' · '+player.score+' pts' : 'Team · '+s.score+' pts') :
      v.help??v.prompt+' '+[...v.choices,...(v.actions||[])].map(c=>c.cmd).join(' / ')+' · '+v.hint);
    s.help={command:text,text:text==='!game'?v.hint.split('. ')[0]:tip,until:clock()+6000,requestedBy:reply?player?.key:null};
    log(tip);
    if (s.bot && msg.provider==='twitch' && post && clock()-lastReply>=20000) {
      sendTip(s,tip);
    }
  }
  // Changes in deployment can make a queued lane order unreachable. Keep
  // every other player's order and the current deadline intact.
  function recheckOrders(s){
    if(!s.game.orderError)return;
    for(const [id,cmd] of s.votes){
      const player=s.players.get(id);
      const issue=s.game.orderError(s.state,cmd,player);
      if(issue){
        s.votes.delete(id);
        log(player.label+' · Assignment changed. '+issue);
      }
    }
    if(!s.votes.size)s.deadline=0;
  }
  function receive(msg) {
    tick();
    if (!claims(msg)) return false;
    const s=session,now=clock();
    if (msg.replayed || (live && !msg.authorId) || !Number.isFinite(msg.at) || msg.at<s.started) return true;
    const source=msg.provider??msg.platform;
    const identity=JSON.stringify([source,msg.channelId??'',msg.authorId??msg.name.normalize('NFKC').toLowerCase()]);
    const receipt=JSON.stringify([source,msg.channelId??'',msg.providerId??msg.id]);
    if (msg.providerId||msg.id) {
      if (s.seen.has(receipt)) return true;
      s.seen.add(receipt);
      if(s.seen.size>4000) s.seen.delete(s.seen.values().next().value);
    }
    const text=fold(msg.text);
    let player=s.players.get(identity);
    if(s.results){
      if(player&&msg.at>=s.finished&&honor(s.results,s.honorVotes,Number(player.key),text).ok)revision++;
      return true;
    }
    const returning=s.returning.get(identity);
    if(s.orderAt){
      if(s.phase!=='open'||msg.at<s.opened)return true;
      if(live&&(source!=='twitch'||!msg.channelId||msg.at<now-12000||msg.at>now+2000||
          msg.at<(s.orderAt.get(identity)??s.opened)))return true;
      if((s.game===millwater||s.game===walls||s.game===ferry)&&!player&&(text==='!password'||text.startsWith('!link ')))return true;
      if((s.game===walls||s.game===ferry)&&!player&&text==='!join'){
        const error=s.game.entryError(s.state,text,null,returning?.state);
        if(error){log(error);return true;}
      }
    }
    if(s.game===boss){
      const giant=live&&msg.authorId===msg.channelId;
      if(giant||s.game.bossVerbs.includes(text.split(' ')[0])){
        if(giant&&msg.role==='broadcaster'&&!handleBoss(s,text,msg.name))s.orderAt.set(identity,msg.at);
        return true;
      }
      if(!player&&(text==='!password'||text.startsWith('!link ')))return true;
      if(text==='!join'&&(s.timer.remaining(identity,s.state.now)||
        (!player&&s.game.entryError(s.state,text,null,returning?.state))))return true;
    }
    if(s.game.keepProgress&&msg.at<(player?.joined??returning?.at??s.started))return true;
    if (text==='!leave' || text==='!game leave') {
      if (player && msg.at>=player.joined) {
        const saved=s.game.checkout?.(s.state,player);
        if(saved){
          const {score,moves,support}=player;
          s.returning.set(identity,{state:saved,at:msg.at,
            progress:s.game.keepProgress?{score,moves,support}:null});
        }
        const result=s.game.leave?.(s.state,player.key);
        if(s.help?.requestedBy===player.key)s.help=null;
        onLeave?.(player.key);
        s.waiting.delete(identity);
        s.players.delete(identity);
        projectScores(s);
        s.votes.delete(identity);
        recheckOrders(s);
        if (!s.votes.size) s.deadline=0;
        log(player.label+' left the game.');
        if(result?.end && s.phase!=='ended'){
          s.paused=null; s.unlock=0;
          s.note=result.note;
          remember(s,s.note);
          settle(s,result);
        }
      }
      return true;
    }
    const linking=text.startsWith('!link ');
    const access=linking||text==='!join'||text==='!password';
    if(s.game===wagons&&!player&&access&&(text!=='!join'||s.phase!=='open'||msg.at<s.opened)){
      log('Type !join before pairing your wagon.');
      return true;
    }
    if(s.game===aisle&&!player&&access&&(text!=='!join'||s.phase!=='open'||msg.at<s.opened)){
      log('Type !join during an open shift before pairing.');
      return true;
    }
    if (!access && (s.phase!=='open' || msg.at<s.opened || (s.unlock && !s.game.queueMoves))) return true;
    // League check-ins are deliberate chat input. Never count private panel
    // polls, pass requests or queued messages from a pause as player activity.
    if (s.id==='rift' && s.game.activity && player && (text==='!join'||text==='!league') &&
        s.phase==='open' && msg.at>=s.opened && !s.timer.remaining(identity,s.state.now) &&
        s.state.now>=(player.checkInAt??0)) {
      s.game.activity(s.state,player);
      player.checkInAt=s.state.now+actionMs;
    }
    const reply=s.game.query?.(s.state,player,text);
    if (text==='!game' || text==='!score'||reply) { help(msg,player,text,reply); return true; }
    if (!access && s.unlock && player?.key===s.lastMover) return true;
    if (!access && (s.timer?s.timer.remaining(identity,s.state.now)>0:player&&live&&now-player.at<1100)) {
      if(s.game===ferry&&player)reject(s,player,'Wait 0.8 seconds');
      return true;
    }
    if (!player) {
      if(s.game===ferry&&!access){log('Type !join before cooking.');return true;}
      if(!returning&&s.game.closed?.(s.state)){
        if(s.game===walls){log('The last council is closed. Return with !join.');return true;}
        if(s.game===millwater){log('New plots are closed. Return to your block with !join.');return true;}
        if(s.game===boss){log('Entry closed. Join the next show.');return true;}
        if(s.game===wagons){log('No new wagons now. Rejoin a parked wagon with !join.');return true;}
        if(s.game===aisle){log('No new aprons this shift.');return true;}
        log(s.game===cork?'No new stalls this night.':s.game===seal?'The final battle has begun. Join the next election.':'The summit is open for existing climbers only.');
        return true;
      }
      if (s.players.size>=(s.game.capacity??500)) { log('All player places are taken.'); return true; }
      const seat=s.serial+1;
      const labelNumber=s.game===cork?(returning?.state.n??s.state.ledger.stalls.size+1):
        s.game===wagons||s.orderAt?(returning?.state.n??s.state.seats.size+1):
        s.game===aisle?(returning?.state.n??s.state.workers.size+1):seat;
      player={key:String(seat),label:seatLabel(s,labelNumber,msg.name),score:0,moves:0,at:-Infinity,joined:msg.at};
    }
    // The kitchen parser doesn't need a public board for every incoming
    // message in a rush. Snapshots are projected at the normal output rate.
    const v=s.game===ferry?null:view();
    const personal=s.game.personalVerbs?.includes(text.split(' ')[0].slice(1));
    if(!access&&personal&&s.game.validPersonal?.(s.state,text,context(player))===false){
      log('Choose one of the available actions.');return true;
    }
    const canonical=access||personal ? text : s.game.parse ? s.game.parse(s.state,text,{...context(player),returning:returning?.state}) :
      v.choices.find(choice=>fold(choice.cmd)===text)?.cmd;
    if (!canonical) {
      if(s.game===ferry)reject(s,player,'Unknown order · !help');
      else log(s.game.orderError?.(s.state,text,player)||'Try '+v.choices.map(c=>c.cmd).join(' or '));
      return true;
    }
    const joined=!s.players.has(identity);
    if(joined&&!access&&!personal&&s.game.entryError){
      const issue=s.game.entryError(s.state,canonical,player,returning?.state);
      if(issue){log(issue);return true;}
    }
    if (linking && !onPair?.({round:s.round,key:player.key,provider:source,name:msg.name,command:text})) return true;
    if (joined) {
      if(returning?.progress)Object.assign(player,returning.progress);
      s.players.set(identity,player); s.serial++; revision++;
    }
    const deploying=!player.named;
    if(deploying){
      player.named=true;
      s.game.join?.(s.state,player,{...context(player),returning:returning?.state});
      projectScores(s);
      s.returning.delete(identity);
      recheckOrders(s);
    }
    if (source!=='rehearsal-crowd' && !linking && (joined || text==='!password')) onAccess?.({id:s.id,round:s.round,key:player.key,
      provider:source,authorId:msg.authorId,name:live?'':msg.name,explicit:text==='!password'});
    if(s.timer&&s.bot&&post&&source==='twitch'&&!s.bulletin){
      if(s.game===league)s.bulletin=leagueBulletin;
      if(s.id==='village')s.bulletin=winterBulletin;
      if(s.game===tower)s.bulletin=towerBulletin;
      if(s.game===lastshop)s.bulletin=shopBulletin;
      if(s.game===seal)s.bulletin=sealBulletin;
      if(s.game===cork)s.bulletin=corkBulletin;
      if(s.game===aisle)s.bulletin=aisleBulletin;
      if(s.game===wagons)s.bulletin=wagonsBulletin;
      if(s.game===boss)s.bulletin=bossBulletin;
      if(s.game===millwater)s.bulletin=millwaterBulletin;
      if(s.game===walls)s.bulletin=wallsBulletin;
      if(s.game===ferry)s.bulletin=ferryBulletin;
      if(s.game===legends.climber)s.bulletin=climbBulletin;
      if(s.bulletin)s.reports=new Set();
    }
    if (access) {
      if(s.game===boss&&text==='!join'){
        if(!joined){
          if(s.game.canMove(s.state,player))immediate(s,identity,player,text,false);
        }else{
          s.timer.commit(identity,s.state.now);
          if(s.bulletin)reportMatch(s);
        }
        s.orderAt.set(identity,msg.at);
      }
      if((s.game===millwater||s.game===walls||s.game===ferry)&&text==='!join'){
        if(s.game===ferry&&!joined)ferry.locate(s.state,player);
        if(s.game===walls){
          s.state.locator=null;
          if(!joined)walls.locate(s.state,player);
        }
        s.orderAt.set(identity,msg.at);
        if(joined&&s.bulletin)reportMatch(s);
      }
      if(text==='!join') s.focus=publicNumber(s,player);
      revision++;return true;
    }
    if(deploying&&!personal){
      const issue=s.game.orderError?.(s.state,canonical,player);
      if(issue){log(issue);return true;}
    }
    if(s.game.canMove&&!s.game.canMove(s.state,player)) {
      log(player.label+' is watching until next round.');
      return true;
    }
    if(s.timer){
      immediate(s,identity,player,canonical,personal);
      if(s.orderAt&&s.timer.remaining(identity,s.state.now))s.orderAt.set(identity,msg.at);
      return true;
    }
    player.at=now;
    s.focus=Number(player.key);
    if(personal) {
      const result=s.game.personal(s.state,text,{...context(player),pending:s.votes.get(identity)});
      if(!result || result.error) {log(result?.error||v.hint);return true;}
      if(result.move){apply(result.move,player);return true;}
      player.score+=Math.max(0,Math.trunc(result.points??0));
      player.support=(player.support||0)+1;
      award(s,result);
      s.note=result.note;
      remember(s,result.note);
      return true;
    }
    if (s.unlock && s.game.queueMoves) {
      // Show each jump in full. Updating a pending move never advances its place.
      s.waiting.set(identity,canonical);
      log(player.label+' queued '+canonical);
    } else if (v.seconds>0) {
      if (!s.votes.has(identity)) player.moves++;
      s.votes.set(identity,canonical);
      if (!s.deadline && s.pace!=='manual') s.deadline=now+1000*(v.seconds+(s.pace==='relaxed'?15:0));
      if(s.pace==='normal'&&s.turn&&s.game.readySeconds&&s.votes.size===s.players.size)
        s.deadline=Math.min(s.deadline,now+1000*s.game.readySeconds);
      log(player.label+(s.game.individual?(s.id==='checkpoint'?' submitted a ruling.':' locked in a move.'):' chose '+canonical));
    } else apply(canonical,player);
    return true;
  }
  function snapshot(output=false) {
    tick();
    const s=session;
    if (!s || (output && !s.visible)) return {phase:'idle',revision,...(output?{}:{preview:previewGames(),
      records:Object.fromEntries([...available].map(id=>[id,book.get(id).wins])),warning:book.warning()})};
    const v=view(), vote=ballot(), now=s.paused??clock();
    const {id,phase,score,note,turn,end,pace,visible,anonymous}=s;
    if(s.results){
      v.scene.results=structuredClone(s.results);
      v.prompt=s.results.left?'Honor another player on either team. You can change your choice until voting closes.':'Final standings';
      v.hint=(s.results.left?(s.anonymous?'!honor #number':'!honor @username or !honor #number')+' · '+s.results.left+'s left. ':'')+
        'MVP earns one point per KDA and two per honor.';
      v.choices=[];v.actions=[];
    }
    const {scene,stats,prompt,choices,hint,seconds,actions=[]}=v;
    if(scene.aisle)scene.aisle.showHelp=s.help?.command==='!help'||s.help?.command==='!game';
    if(scene.ferry){
      scene.ferry.showHelp=s.help?.command==='!help'||s.help?.command==='!game';
      if(s.help?.command==='!score')scene.ferry.scoreFor=s.state.people.get(s.help.requestedBy)??0;
    }
    if(scene.walls){
      scene.walls.showHelp=s.help?.command==='!help'||s.help?.command==='!game';
      if(scene.walls.locator?.n!==s.focus)scene.walls.locator=null;
      if(s.help?.command==='!score')scene.walls.scoreFor=s.help.requestedBy?s.focus:0;
      if(phase==='ended'&&!scene.walls.ending){
        // Host cancellation ends the broadcast without settling a win or loss.
        Object.assign(scene.walls,{ending:'closed',phase:'ended',commands:[],locator:null,reason:note,hint:note});
      }
    }
    if(scene.millwater)scene.millwater.showHelp=s.help?.command==='!help'||s.help?.command==='!game';
    if(scene.wagons)scene.wagons.showHelp=s.help?.command==='!help'||s.help?.command==='!game';
    const ctx=context();
    const ready=new Set([...s.votes.keys()].map(key=>s.players.get(key)));
    const crew=[...s.players.values()].sort((a,b)=>b.at-a.at).map(p=>{
      const member=s.game.member?.(s.state,p,{...ctx,player:p});
      return {number:publicNumber(s,p),label:p.named?p.label:'Player '+p.key,score:p.score,ready:s.game.individual&&ready.has(p),
        team:member?.team,lane:member?.lane,unit:member?.unit,
        ...(id==='rift'&&member?{hp:member.hp,maxHp:member.maxHp,recovering:member.recovering,inactive:member.inactive}:{}),
        role:member?.role??(s.id==='battler'?'Recruiter':'Explorer'),
        level:member?.level??Math.floor(p.score/10)+1,
        detail:member?.detail??(p.moves+' picks · '+p.score/10+' wins backed')};
    });
    const common={id,phase,revision,...(s.timer?{realtime:true,cooldownMs:actionMs}:{}),score,note,turn,end,pace,visible,scene,stats,prompt,choices,hint,
      actions,crew,focus:s.focus,history:s.history.slice(),individual:!!s.game.individual,...audio(id,output),
      seconds:seconds>0 ? seconds+(pace==='relaxed'?15:0) : 0,players:s.players.size,
      votes:s.votes.size,counts:vote.counts.slice(0,6),leading:vote.leading,
      remaining:s.deadline ? Math.max(0,s.deadline-now) : null,animating:!!s.unlock,
      help:s.help?.text??'',queued:s.waiting.size};
    if(output && s.game.individual) return {...common,leading:null,counts:[]};
    if (output) return common;
    // Match by seat, never by display name. Anonymous rehearsals must still
    // offer the viewer's actual orders. Keep this mapping off live and OBS.
    if(!live && s.game.capacity===99){
      common.practiceSeats={};
      for(const name of practiceNames){
        const player=s.players.get(JSON.stringify(['local','',name.toLowerCase()]));
        if(player){
          const commands=playerChoices(s,player,v).map(choice=>choice.cmd);
          common.practiceSeats[name]={number:publicNumber(s,player),commands};
        }
      }
    }
    const {wins,plays,best}=book.get(id);
    return {...common,simulated:s.extras?.length||0,jobs:!!s.game.interactions?.length,hostChoices:v.hostChoices??[],round:s.round,anonymous,bot:s.bot,events:s.events,wins,plays,best,
      warning:botWarning||book.warning(),leaders:[...s.players.values()].sort((a,b)=>b.score-a.score)
        .slice(0,6).map(({label,score})=>({label,score}))};
  }
  function profile(round,key) {
    if (!session || session.round!==round) return null;
    const player=[...session.players.values()].find(p=>p.key===key);
    if (!player) return null;
    // Private polling needs the board and this player, never the full OBS roster.
    tick();
    const v={...view(),animating:!!session.unlock};
    const {id,phase,turn,end}=session;
    const {prompt,hint}=v;
    const players=session.players.size;
    const stats=playerStats(session,player,v);
    stats.personal.unshift(...(session.game.extraStats?.(session.state,player)??[]));
    const role=session.game.member?.(session.state,player,context(player));
    if(session.timer){
      stats.personal.unshift({label:'My actions',value:player.moves+(player.support||0)});
    }else if(session.game.individual&&id!=='checkpoint'){
      const pending=session.votes.get([...session.players].find(([,p])=>p===player)?.[0]);
      if(pending){
        stats.personal.unshift({label:'Locked in',value:pending});
        if(session.game.destination)stats.personal.push({label:'Target room',
          value:session.game.destination(session.state,player,pending)+1});
      }
    }
    if(role) stats.personal.unshift({label:role.role,value:role.detail});
    if(session.results){
      const {rows,mvp,left}=session.results;
      const row=rows.find(r=>r.n===Number(key));
      const given=rows.find(r=>r.n===session.honorVotes.get(Number(key)));
      if(left)stats.personal.push({label:'Honor time',value:left+'s'});
      if(given)stats.personal.push({label:'You honored',value:given.label});
      if(row)stats.personal.unshift({label:'KDA',value:row.kda.toFixed(2)},{label:'Honors',value:row.honors},
        {label:left?'MVP leader':'MVP',value:rows.find(r=>r.n===mvp)?.label??'—'});
    }
    const watching=session.game.canMove?.(session.state,player)===false;
    return {id,phase,turn,players,number:publicNumber(session,player),label:player.label,score:player.score,
      ...(session.timer?{cooldownMs:actionMs}:{}),
      prompt:id==='climber'&&role?.role==='Escaped'?'Safe at the summit.':watching?'Spectating · Join again next round.':prompt,hint,
      choices:playerChoices(session,player,v),
      note:phase!=='ended'?'':session.game===walls&&(end==='won'||end==='lost')?
        (session.winners?.has(key)?'Your house took the saddle':'A rival house won'):(session.game===aisle||session.game===cork||session.game===tower||session.game===seal&&end!=='draw')&&session.winners?
        (session.winners.has(key)?'Victory':'Defeat'):end==='draw'?'Draw':end==='won'?
        (session.winners&&!session.winners.has(key)?'Round finished':'Victory'):
        end==='lost'?'Try again':'Round finished',...stats};
  }
  function current(){return session?{id:session.id,round:session.round,phase:session.phase}:null;}
  function reset(){session=null;revision++;}
  function fastFrames(){
    return session?.game===boss&&session.phase==='open'&&session.state.fight.active&&
      (session.state.origin!==null||!!session.state.fight.move||session.state.fight.held.length>0||session.state.fight.jump!==null);
  }
  return {receive,claims,snapshot,tick,control,reset,profile,current,fastFrames};
}
