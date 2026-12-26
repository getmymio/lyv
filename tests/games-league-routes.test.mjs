import test from 'node:test';
import assert from 'node:assert/strict';
import {charts,travelTimes,travelPoint} from '../public/games/league-paths.js';
import {leagueBoard,leagueLabels} from '../public/games/league-map.js';
import {movementDuration} from '../public/games/league-world.js';

const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);

test('motion fills the simulation step and limits formation correction speed',()=>{
  for(const portrait of [false,true]){
    assert.equal(movementDuration(3,portrait,200),.2);
    assert.equal(movementDuration(12,portrait,300),.3);
    assert.equal(movementDuration(3,portrait,0),.2);
    for(const distance of [15,25,55,110,190]){
      assert.ok(distance/movementDuration(distance,portrait,200)<=(portrait?275:200));
    }
  }
});

test('a gank changes roads through junctions without visiting the destination monster',()=>{
  const route={lane:0,p:.46,to:2,landingP:.6};
  for(const chart of charts){
    const at=progress=>travelPoint(chart,{...route,progress},'gank');
    assert.ok(distance(at(0),chart.at(0,.46))<1e-6);
    assert.ok(distance(at(1),chart.at(2,.6))<1e-6);
    assert.ok(distance(at(.5),chart.camps[2])>40);
    const points=Array.from({length:101},(_,i)=>at(i/100));
    assert.ok(points.some(p=>chart.routes[1].pts.some(q=>distance(p,q)<12)),
      'opposite outer lanes cross a center junction');
    const steps=points.slice(1).map((p,i)=>distance(p,points[i]));
    assert.ok(Math.max(...steps)<1.08*steps.reduce((a,b)=>a+b,0)/steps.length);
  }
});

test('a gank at the current lane position retains a valid formation direction',()=>{
  for(const chart of charts)for(let lane=0;lane<3;lane++){
    const r={lane,p:.28,to:lane,landingP:.28,progress:.5};
    assert.deepEqual(travelPoint(chart,r,'gank'),chart.at(lane,r.p));
  }
});

test('all hunt routes meet their own camp, then the exact fixed landing, in both compositions',()=>{
  for(const chart of charts)for(let lane=0;lane<3;lane++)for(let to=0;to<3;to++){
    for(const p of [.04,.26,.5,.75,.96]){
      const landingP=p<.5?.34:.66;
      const at=progress=>travelPoint(chart,{lane,p,to,landingP,progress},'hunt');
      assert.ok(distance(at(0),chart.at(lane,p))<1e-6);
      assert.ok(distance(at(.5),chart.camps[to])<1e-6);
      assert.ok(distance(at(1),chart.at(to,landingP))<1e-6);
      for(let i=0;i<=100;i++){
        const point=at(i/100);
        assert.ok(Math.abs(Math.hypot(point.dx,point.dy)-1)<1e-6);
        if(i)assert.ok(distance(point,at((i-1)/100))<56,'no jumps through corners');
      }
    }
  }
});

test('travel timing accounts for route length, with shared 200 ms steps',()=>{
  const direct=travelTimes({lane:1,p:.31,to:0,landingP:.27},'gank');
  const cross=travelTimes({lane:2,p:.3,to:0,landingP:.72},'gank');
  assert.ok(direct.approach>=3200 && cross.approach>direct.approach);
  assert.equal(direct.exit,0);
  for(const mode of ['gank','hunt'])for(let lane=0;lane<3;lane++)for(let to=0;to<3;to++){
    const times=travelTimes({lane,p:.33,to,landingP:.58},mode);
    assert.equal(times.approach%200,0);
    assert.equal(times.exit%200,0);
    if(mode==='hunt')assert.ok(times.exit>0 && times.approach>0);
  }
});

test('the display removes inactive participants and shows damaged camp health',()=>{
  for(const portrait of [false,true]){
    const w=portrait?900:1200,h=portrait?1600:675;
    const state={viewport:{w,h,portrait},started:true,elapsed:5000,winner:null,remaining:50000,
      kills:[0,0],cores:[100,100],coreMax:100,minions:[],
      events:[{kind:'death',from:{id:'c0'},to:{id:'h3',p:.25,lane:2}}],
      towers:Array.from({length:6},(_,i)=>({team:i>2?1:0,lane:i%3,hp:100,maxHp:100,p:i>2?.76:.24})),
      camps:[{id:'c0',lane:0,hp:63,maxHp:105,engaged:true}],
      heroes:[{id:'h1',n:1,team:0,lane:0,p:.33,inactive:true},
        {id:'h-2',n:-2,team:1,lane:1,p:.72,hp:80,maxHp:100,level:1,bot:true}]};
    const plan={w,h,portrait,units:[]};
    leagueBoard({actor:()=>assert.fail('inactive hero was rendered'),ground(){},backdrop(){},encounter:s=>plan.encounter=s},state);
    const marks=leagueLabels(plan);
    assert.match(marks,/63\s*\/\s*105/);
    assert.match(marks,/data-troop="h-2"/);
    assert.match(marks,/CPU 2/);
    const death=plan.encounter.anchors.h3;
    assert.ok(distance({x:death.px,y:death.py},charts[+portrait].camps[0])<60,
      'a defeated hunter falls at the monster, not on the old lane');
  }
});

test('a solo champion passes structures smoothly and faces the monster while fighting',()=>{
  for(const portrait of [false,true]){
    const w=portrait?900:1200,h=portrait?1600:675;
    const state={viewport:{w,h,portrait},cores:[100,100],coreMax:100,events:[],minions:[],
      towers:Array.from({length:6},(_,i)=>({id:'t'+i,team:i>2?1:0,lane:i%3,hp:100,maxHp:100,p:i>2?.76:.24})),
      camps:[0,1,2].map(lane=>({id:'c'+lane,lane,hp:100,maxHp:100}))};
    let point;
    const display={actor:(...args)=>point=args.at(-1),ground(){},backdrop(){},encounter(){}};
    for(const mode of ['gank','hunt'])for(let lane=0;lane<3;lane++)for(let to=0;to<3;to++){
      const route={lane,p:.25,to,landingP:.34};
      const {approach,exit}=travelTimes(route,mode);
      state.heroes=[{id:'h1',n:1,team:0,lane,p:route.p,mode,route}];
      let last;
      for(let t=0;t<=approach+exit;t+=200){
        route.progress=!exit?t/approach:t<=approach?.5*t/approach:.5+.5*(t-approach)/exit;
        leagueBoard(display,state);
        if(last)assert.ok(distance(point,last)<(portrait?73:53),'avoid obstacles without hopping past them');
        if(exit&&t===approach){
          const camp=charts[+portrait].camps[to];
          assert.ok(distance(point,camp)>(portrait?33:24));
          assert.ok(Math.abs(point.heading-Math.atan2(camp.x-point.x,(camp.y-point.y)/.735))<.01);
        }
        last=point;
      }
    }
  }
});
