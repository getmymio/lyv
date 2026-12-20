// A passenger's actual documents are public. Only the server judges them.
const decisions = ['!approve','!deny','!detain'];
const ports = ['Pearl','Coral','Reed','Opal'];
const crew = ['Len Moss','Kira Lake','Vera Gold','Robin West','Jules Bean','Ash Ford','Finne Vale','Min Rivers'];
const choose = (n,random) => Math.floor(n*random());
function inspector(s,key) {
  return s.inspectors[key]??={calls:0,hits:0,streak:0,pledged:false,used:false,last:''};
}
function passenger(s,random) {
  const index=s.index, day=s.day, port=s.port;
  const weight=3+choose(15,random);
  const outcome=s.deck[index];
  const expired=outcome===1 && (index<2 || random()<.5);
  const badSeal=outcome===1 && !expired;
  return {name:crew[(s.first+index)%crew.length],day,port,
    valid:day+(expired?-1-choose(3,random):outcome===2 && index===4?-1:choose(4,random)),
    seal:badSeal ? ports[(ports.indexOf(port)+1+choose(ports.length-1,random))%ports.length] : port,
    kg:weight,actual:weight+(outcome===2?(random()<.5?-1:1)*(1+choose(2,random)):0),
    number:1+index,portrait:(s.first+index)%crew.length};
}
export const checkpoint={
  individual:true,
  personalVerbs:['pledge'],
  personal(s,text,{player}){
    const p=inspector(s,player.key);
    if(text!=='!pledge'||p.used||p.pledged) return {error:'One pledge per inspector per shift. Use it before the case closes.'};
    p.pledged=true;
    return {note:player.label+' pledged double points on their next ruling.'};
  },
  member(s,player) {
    const p=s.inspectors[player.key];
    return {role:p?.hits>=3?'Chief inspector':'Inspector',level:1+(p?.hits||0),
      detail:p?(p.hits+'/'+p.calls+' correct · '+(p.pledged?'×2 armed':p.streak+' streak')):'Ready for a case'};
  },
  leave(s,key){delete s.inspectors[key];},
  verbs:['approve','deny','detain'],
  create({random}) {
    const deck=[0,1,2,choose(3,random),choose(3,random)];
    for(let i=4;i>0;i--){const j=choose(i+1,random); [deck[i],deck[j]]=[deck[j],deck[i]];}
    const s={index:0,correct:0,inspectors:{},first:choose(crew.length,random),day:10+choose(17,random),
      port:ports[choose(ports.length,random)],deck,previous:null};
    s.card=passenger(s,random);
    return s;
  },
  view(s,{animating}) {
    const reveal=!!s.previous && (animating||s.index===5);
    const scene=reveal?s.previous:s.card;
    return {scene,seconds:30,stats:['Case '+scene.number+'/5','Correct '+s.correct,'Goal 4'],
      prompt:reveal?scene.reason:'Detain a weight mismatch first. Deny an expired pass or wrong seal. Otherwise approve.',
      hint:'Each inspector scores their own ruling. Clear 4 of 5. With 8 or more answers, at least half must be right. Otherwise one correct call clears a case. A pass is valid through its printed day.',
      actions:[{cmd:'!pledge',label:'Double your next correct ruling · one try'}],
      choices:decisions.map((cmd,i)=>({cmd,label:['All clear','Invalid pass','Bag mismatch'][i]}))};
  },
  tie(s,tied){return tied[0];},
  act(s,cmd,{random,legacy,responses}){
    const c=s.card;
    const required=c.actual!==c.kg?2:c.valid<c.day || c.seal!==c.port?1:0;
    const reason=required===2?'Bag mismatch · '+c.kg+' kg declared, '+c.actual+' kg weighed.':
      c.valid<c.day?'Expired · valid to day '+c.valid+', today is day '+c.day+'.':
      c.seal!==c.port?'Wrong seal · '+c.seal+' instead of '+c.port+'.':'The seal, dates and luggage all check out.';
    const awards=[];
    for(const {player,cmd:answer} of responses??[]){
      const p=inspector(s,player.key);
      p.calls++;
      if(answer===decisions[required]){
        p.streak++; p.hits++;
        awards.push({key:player.key,points:p.pledged?2:1});
      } else p.streak=0;
      if(p.pledged){p.used=true;p.pledged=false;}
    }
    const needed=responses?.length>=8?Math.ceil(responses.length/2):1;
    const good=responses?awards.length>=needed:cmd===decisions[required];
    s.correct+=Number(good);
    s.previous={...c,good,reason,verdict:decisions[required].slice(1)};
    s.index++;
    const note=(responses?awards.length+'/'+responses.length+' correct':good?'Correct':'Missed')+' · '+decisions[required].slice(1)+' · '+reason;
    if (s.index===5) return {end:s.correct>=4?'won':'lost',points:+good,
      awards,note:s.correct+'/5 cases cleared · '+reason,legacy:{best:Math.max(legacy.best||0,s.correct)}};
    s.card=passenger(s,random);
    return {points:+good,delay:5,note,awards};
  }
};
