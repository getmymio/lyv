// Pure postgame rules shared by the room and the portable practice match.
// Only these aggregates go on the broadcast. Voter choices stay in the room.
const kda=row=>(row.kills+row.assists)/Math.max(1,row.deaths);
const fold=s=>s.normalize('NFKC').trim().toLowerCase().replace(/\s+/g,' ');
function rank(results){
  for(const row of results.rows) row.score=row.kda+row.honors*2;
  results.rows.sort((a,b)=>b.score-a.score||b.honors-a.honors||b.kills-a.kills||
    b.assists-a.assists||b.damage-a.damage||a.n-b.n);
  results.mvp=results.rows.find(h=>!h.bot)?.n??null;
  for(const team of results.teams)
    team.honors=results.rows.reduce((n,r)=>n+(r.team===team.team?r.honors:0),0);
}
export function createResults(scene,crew){
  const labels=new Map(crew.map(p=>[p.number,p.label]));
  const rows=scene.heroes.map(({n,team,role,level,bot,kills=0,deaths=0,assists=0,damage=0})=>{
    const row={n,team,role,level,bot:!!bot,label:bot?'CPU':labels.get(n)||'Player '+n,kills,deaths,assists,damage,honors:0};
    return {...row,kda:kda(row)};
  });
  let pages=1;
  const teams=[0,1].map(team=>{
    const roster=rows.filter(r=>r.team===team);
    pages=Math.max(pages,Math.ceil(roster.length/10));
    const sum=key=>roster.reduce((total,r)=>total+r[key],0);
    const row={team,kills:scene.kills?.[team]??sum('kills'),deaths:scene.teamDeaths?.[team]??sum('deaths'),
      assists:scene.teamAssists?.[team]??sum('assists'),damage:scene.teamDamage?.[team]??sum('damage')};
    return {...row,kda:kda(row)};
  });
  const seconds=rows.filter(h=>!h.bot).length>1?45:0;
  const results={teams,rows,seconds,left:seconds,page:0,pages};
  rank(results);
  return results;
}
export function advanceResults(results,elapsedMs){
  const elapsed=Math.max(0,elapsedMs);
  const left=Math.max(0,results.seconds-Math.floor(elapsed/1000));
  const page=Math.floor(elapsed/7000)%results.pages;
  if(left===results.left&&page===results.page)return false;
  Object.assign(results,{left,page});
  return true;
}
export function honor(results,votes,voterNumber,text){
  const reject=message=>({ok:false,message});
  if(!results?.left)return reject('Honors are closed.');
  const players=results.rows.filter(r=>!r.bot);
  if(!players.some(r=>r.n===voterNumber))return reject('Only players in this match can honor.');
  const target=/^!honor\s+@?(.+)$/.exec(fold(text))?.[1];
  if(!target)return reject('Use !honor @username or !honor #number.');
  const matches=players.filter(r=>/^#\d+$/.test(target)?r.n===Number(target.slice(1)):fold(r.label)===target);
  if(matches.length!==1)return reject('Check the name or use the player number on the board.');
  const row=matches[0];
  if(row.n===voterNumber)return reject('Choose another player to honor.');
  const old=votes.get(voterNumber);
  if(row.n===old)return reject('You have already honored '+row.label+'.');
  if(old!==undefined)players.find(r=>r.n===old).honors--;
  votes.set(voterNumber,row.n);
  row.honors++;
  rank(results);
  return {ok:true,message:'You honored '+row.label+'.'};
}
