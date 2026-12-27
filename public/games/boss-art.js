import {ink,shade,cream,paper,violet,mint,aqua,pink,gold,brass,skin,coral,costume,tau} from './boss-ink.js';
import {clamp} from './boss-layout.js';

function bell(d,x,y,k,wobble,rung){
  const {begin,end,oval,dot,rect,path,blend,flare}=d;
  begin(x,y,k,k,wobble);
  if(rung){
    dot(0,0,24,mint,6);
    path('M-11 -1L-2 8 13 -9',null,7);
  }else{
    dot(0,37,13,brass,6);
    dot(0,-39,11,gold,5);
    dot(0,-39,3,ink);
    path('M-40 29Q-27 14 -27 -5C-26 -45 26 -45 27 -5Q27 14 40 29Z',blend(-36,34,'#ff9a28',gold,'#fff885',brass),6);
    path('M8 -26Q24 -15 23 -1Q24 15 31 26H10Q22 0 8 -26Z','#ee7427');
    path('M-15 6Q-17 -13 -7 -17',null,7,paper);
    rect(-42,24,84,13,gold,5,7);
    oval(-25,30,10,2,paper);
    flare(22,-26,16);
  }
  end();
}

function glove(d,x,y,flip,angle,punch,open){
  const {begin,end,rect,path,blend,line,star}=d;
  const k=.89+punch*.19;
  begin(x,y,k*flip,k,angle);
  rect(-48,38,92,60,ink,6,9);
  rect(-51,30,95,60,blend(30,90,aqua,mint,'#2ba2d4'),7,10);
  path('M-46 68H39',null,9,paper);
  path('M-46 39C-97 4 -86 -56 -48 -76Q-3 -104 38 -73Q68 -54 61 -13C100 -4 71 50 42 53Q-13 67 -46 39Z',ink,7);
  path('M-47 30C-89 1 -84 -61 -40 -79Q-2 -95 31 -76Q70 -57 55 -20Q34 28 5 36Q-19 47 -47 30Z',blend(-89,38,'#ff98c9',pink,'#ea215e'),7);
  path('M-66 -10C-57 16 -25 36 4 18L27 9C3 45 -44 52 -66 -10Z','#c81a68');
  path('M-52 -48Q-22 -78 8 -64',null,9,paper);
  path('M-60 -35L-62 -28',null,8,paper);
  path('M31 -35Q43 -30 55 -20',null,6);
  begin(0,13,1,1,open ? .32 : 0);
  path('M1 -5C20 -32 59 -47 68 -25C80 13 29 49 -3 25',pink,7);
  path('M42 -23L55 -25',null,6,paper);end();
  star(-18,-17,21,cream,.18,5,3);
  line(-26,78,-8,78,ink,3);
  end();
}

function boot(d,x,y,flip,angle){
  const {begin,end,rect,path,blend,dot,star}=d;
  begin(x,y,flip,1,angle);
  rect(-48,-95,95,92,violet,8,12);
  rect(-50,-99,99,22,paper,6,6);
  path('M-52 -79H55V-46Q145 -53 154 -10V15H-50Z',blend(-80,18,'#ff8cbd',pink,'#df2466'),9);
  path('M-46 -27Q-8 -3 100 -15L148 -8V10H-46Z','#bc205d');
  rect(-55,3,212,20,cream,7,7);
  path('M24 -61L54 -65M32 -41L63 -47M45 -24L76 -32',null,8,paper);
  path('M94 -33Q112 -35 122 -26',null,6,paper);
  dot(-16,-43,21,ink,3);star(-16,-42,15,cream,-.05);
  end();
}

function head(d,x,y,angle,look,blink,hurt,won){
  const {begin,end,oval,rect,dot,path,blend}=d;
  begin(x,y,1,1,angle);
  path('M-60 67C-140 68 -145 166 -81 169Q-66 221 -14 230Q60 240 81 165Q144 172 128 115Q120 75 81 82Z',blend(79,245,'#f09071',skin,'#ffdab0'),8);
  path('M-74 166Q-46 214 6 214Q49 211 77 170Q46 236 -10 225Q-51 222 -74 166Z','#ee9067');
  path('M-94 72Q-87 -12 -6 0Q98 0 101 86L89 151 61 156 47 95H-53L-62 152 -89 146Z',blend(0,157,'#ffb8d5',pink,'#bc1657'),8);
  path('M-34 82Q-32 11 -15 3H9Q26 6 28 81Z',cream,5);
  path('M-66 54Q-58 28 -43 24',null,9,paper);
  rect(-104,71,213,44,pink,7,12);
  path('M-67 91H67',null,6,paper);
  path('M-98 120H-123V149H-99M100 122H127V150H101',aqua,6);
  oval(61,173,13,8,'#fe889c');oval(-62,173,13,8,'#fe889c');
  for(const side of [-1,1]){
    const cx=side*29,cy=147;
    if(blink||hurt){
      path(side>0?'M42 133L16 146 43 154':'M-42 133L-16 146 -43 154',null,8);
    }else{
      oval(cx,cy,25,26,paper,5);
      dot(cx+look.x*9,cy+look.y*9,10,ink);dot(cx+look.x*9+2,cy+look.y*9-4,3,paper);
      if(!won)path(side>0?'M9 129L40 118':'M-9 129L-40 118',null,7);
    }
  }
  if(hurt){oval(0,190,15,18,ink,3);oval(0,198,10,7,pink);}
  else{
    path('M-36 182Q5 188 36 174Q19 222 -20 201Z',ink,4);
    path('M-30 186Q4 191 29 180L22 190Q-8 198 -25 192Z',paper);
    path('M-10 202Q-2 194 10 199L6 203Z',pink);
  }
  end();
}

// The hand has four poses in one continuous motion. Ready, grab, recoil
// and an elastic yank into the protected bell on a successful reversal.
export function giant(d,f,b,time){
  const {begin,end,oval,dot,rect,path,curve,blend,text,line,star}=d;
  const {center,top,k,t}=f,g=b.guard??{};
  const hit=(b.events??[]).filter(e=>e.at<=t&&t-e.at<540&&e.applied>0).at(-1);
  const kick=hit?Math.sin(clamp((t-hit.at)/540)*Math.PI):0;
  const touch=f.active.find(a=>t-a.at>=1380&&t-a.at<2000&&a.guard!=='open');
  const zone=touch?.zone??g.zone;
  const mode=touch?.guard??g.mode;
  const side=touch?(touch.n%2?-1:1):zone==='mid'?1:-1;
  const swing=touch?clamp((t-touch.at-1390)/160):0;
  const retract=touch?clamp((t-touch.at-1760)/240):0;
  const pull=touch?.reason==='hook'||touch?.reason==='rubber'||touch?.reason==='fuse'?retract:0;
  const bob=Math.sin(time/280)*5,breath=Math.sin(time/180);
  const knees=mode==='stomp'?Math.max(0,Math.sin(time/180))*72:0;
  const bow=(Object.values(b.bells).filter(v=>v>=3).length>=2?10:0)+kick*10;
  const target=f.targets[zone]??f.targets.mid;
  const ax=(target.x-center)/k,ay=(target.y-top)/k;
  begin(center,top,k);
  oval(0,692,321,35,'#37226845');
  oval(0,692,233,21,'#37226866');
  path('M-60 443L-146 547 -128 643M61 443L129 523 126 646',null,66);
  boot(d,-133,673-knees,-1,knees/520);
  boot(d,120,673,1,-kick*.06);
  const hands=[];
  for(const sign of [-1,1]){
    const guard=sign===side&&(mode==='catch'||mode==='bat');
    const amount=guard ? .56+.44*swing : 0;
    const x0=sign*(204+breath*14),y0=(sign<0?194:287)+bob-kick*35;
    const goalX=ax+sign*(100-94*pull),goalY=ay+29;
    const x=x0+(goalX-x0)*amount,y=y0+(goalY-y0)*amount;
    const angle=sign*(.24+Math.cos(time/290)*.13)+(guard?(mode==='bat'?-.93:.42)*sign:0);
    const elbow=sign*246;
    curve(sign*95,247+bob,elbow,Math.max(y+89,317),x,y+36,skin,54,9);
    curve(sign*96,240+bob,elbow-6,Math.max(y+82,310),x,y+36,'#ffe4b8',10);
    hands.push({x,y,sign,angle,guard});
  }
  begin(0,bob*.6);
  path('M-99 209Q-207 232 -141 362L-108 426H102L150 313Q184 224 95 209L27 195H-53Z',blend(201,415,'#ab81ff',violet,'#4836ae'),9);
  path('M-108 215L-151 232 -140 303 -93 345 -120 266Z','#b881fc');
  path('M131 236L121 311 82 376H114L156 301Z','#4c2aa5');
  path('M-104 213L-53 278 -12 248 41 282 89 211 59 193H-73Z',paper,6);
  path('M-94 274L-5 311 89 275 79 300 -5 335 -88 296Z',pink,6);
  star(-4,269,18,brass,0,5,4);
  end();
  const slip=b.floor==='mid'?23+9*breath:0;
  begin(0,slip);
  path('M-115 379L-146 475 -44 511 4 463 38 511 149 479 111 378Z',blend(370,516,'#147db0',aqua,'#27c5c6'),9);
  path('M-141 455L-54 487M48 487L136 459',null,9,paper);
  rect(-127,369,254,53,ink,5,8);
  for(let i=0;i<10;i++)dot(-105+i*23,396,5,cream);
  rect(-54,350,108,87,brass,7,12);
  end();
  begin(kick*-12,bob+bow);
  head(d,0,0,kick*.13,{x:side*.95,y:zone==='high'?-.75:.35},time%2710>2620,kick>.3||pull>.45,b.ending==='lost');
  end();
  for(const hand of hands){
    glove(d,hand.x,hand.y,-hand.sign,hand.angle,hand.guard?swing:0,hand.guard&&mode==='catch');
  }
  for(const key of ['high','mid','low']){
    const target=f.targets[key],rung=b.bells[key]>=3;
    const y=key==='high'?bow+bob:key==='low'?-knees:slip;
    const shake=hit?.zone===key?Math.sin((t-hit.at)/42)*kick*.64:.025*breath;
    bell(d,(target.x-center)/k,(target.y-top)/k+y,key==='mid' ? .78 : .96,shake,rung);
  }
  const title=b.name&&b.name!=='Boss'?('BOSS · '+b.name):'THE BOSS';
  rect(-116,308,232,43,ink,3,13);
  text(title,0,330,23,cream,216);
  line(-94,354,-38,354,mint,4);
  end();
  if(touch?.guard==='catch'&&touch.reply==='cannon'){
    const m=f.markers.find(p=>p.n===touch.n);
    const progress=clamp((t-touch.at-1500)/185);
    const x=target.x-side*101*k,y=target.y+54*k;
    begin(x,y,-side*progress,progress,-side*-.34);
    cannon(d,t-touch.at-1770,0);end();
    if(m&&touch.reason==='hook'&&pull>.05){
      const hand=hands.find(p=>p.guard);
      if(hand)curve(center+hand.x*k,top+hand.y*k,(target.x+m.x)/2,target.y-118,m.x,m.y,mint,8,4);
    }
  }
}
function cannon(d,elapsed,angle){
  const {begin,end,rect,path,oval,dot,blend,star}=d;
  const u=clamp(elapsed/370),blast=Math.sin(u*Math.PI);
  begin(-9-15*blast,0,1+blast*.05,1+blast*.12,angle);
  path('M-23 26Q-63 23 -62 -3Q-63 -33 -29 -32L49 -22V22Z',blend(-32,27,'#ffca56','#ff942e','#dd5c34'),6);
  path('M-41 -18L33 -12',null,6,cream);
  rect(-25,-33,13,63,gold,5,6);
  rect(30,-30,23,61,gold,5,6);
  oval(52,0,11,30,brass,4);
  oval(53,0,7,22,ink);
  dot(-41,-2,5,cream,2);
  if(blast>.01){
    begin(52,0,blast);
    path('M3 -7L34 -23 28 -13 67 -7 45 2 54 18 14 9Z',gold,3);
    star(71,1,19,paper,.4,6);end();
  }
  end();
}

export function machines(d,f,b,time){
  const {begin,end,rect,line,path,curve,dot,oval,star,blend}=d,{t}=f;
  for(const s of f.stations){
    const {x,y,width,right,gunX,gunY}=s;
    const recent=f.active.filter(a=>(a.n-1)%6===s.index).at(-1);
    const next=b.seats.filter(a=>(a.n-1)%6===s.index&&a.active&&a.nextAt!=null)
      .sort((a,b)=>a.nextAt-b.nextAt)[0];
    const aiming=recent&&t-recent.at<460?recent:next;
    const slingshot=aiming?aiming.launcher==='sling':s.index===2||s.index===3;
    const elapsed=recent?t-recent.at:1000;
    const fire=Math.sin(Math.PI*clamp(elapsed/360));
    begin(right?x+width:x,y,right?-1:1,1);
    line(0,52,width*.86,25,ink,18);
    line(0,51,width*.79,27,shade,8);
    for(let i=0;i<Math.floor(width/62);i++)dot(18+i*56,48-i*56*.062,4,cream);
    rect(-6,0,width+12,25,ink,5,7);
    rect(-6,0,width+12,16,brass,5,6);
    for(let i=0;i<Math.floor(width/39);i++)line(18+i*39,4,11+i*39,12,ink,7);
    end();
    for(let i=0;i<Math.ceil(s.count/s.cols);i++)rect(s.start,s.base-i*64,s.bank,7,violet,3,4);
    const target=f.targets[aiming?.zone??'mid'];
    const angle=clamp(Math.atan2(target.y-gunY,Math.abs(target.x-gunX)),-.67,.48);
    begin(gunX,gunY,right?-1:1,1);
    if(slingshot){
      const stretch=next?clamp(1-(next.nextAt-t)/1400):.12;
      curve(0,42,3,0,-32,-31,brass,13,4);curve(0,42,1,0,27,-28,brass,13,4);
      path('M-28 -26L-19 -14M20 -23L13 -11',null,5,cream);
      const X=-34-30*stretch+fire*57,Y=-4+12*stretch;
      curve(-33,-31,X,-26,X,Y,pink,7,3);curve(26,-28,X,-8,X,Y,pink,7,3);
      dot(-33,-31,10,brass,4);dot(26,-28,10,brass,4);oval(X,Y,15,9,violet,5);
    }else{
      rect(-20,3,38,44,violet,5,8);
      cannon(d,elapsed,angle);
    }
    rect(-49,27,98,19,blend(25,46,pink,'#e53668'),5,8);
    for(const z of [-29,29]){
      dot(z,45,17,ink);dot(z,45,10,brass);star(z,45,8,ink,fire);
    }
    end();
  }
}

export function fallenProp(d,f,b,time){
  if(!b.floor)return;
  const {begin,end,rect,path,line,dot,oval,text}=d;
  const y=f.tall?1450:955;
  begin(f.center,y,1,1,b.floor==='low'?Math.sin(time/230)*.055:0);
  if(b.floor==='low'){
    path('M-58 39L0 -21 58 39Z',pink,5);
    rect(-208,-15,416,25,cream,6,9);
    dot(0,0,13,brass,6);
  }else if(b.floor==='mid'){
    rect(-192,-13,384,42,ink,6,18);
    for(let i=0;i<12;i++)dot(-168+(i*29+time*.055)%348,8,12,brass,2);
  }else{
    path('M-193 -8Q0 86 193 -8L160 19Q0 82 -160 19Z',pink,6);
    oval(0,14,116,16,ink);
  }
  const hint=b.floor==='high'?'SLING':b.floor==='mid'?'CANNON':'ANY SHOT';
  rect(-119,-10,238,34,ink,0,9);
  text(hint+' +0.25',0,8,23,mint);
  end();
}

export function fighter(d,p,a,f,time,focus){
  const {begin,end,c,line,rect,path,oval,star,dot,curve,text}=d;
  const {n,x,y,size,shot}=p;
  const body=shot?.body??a.body,hue=costume[body]??aqua;
  const active=a.active||shot,phase=time/237+n*1.734;
  const sway=Math.sin(phase),rush=p.loading||0;
  const sign=p.index%2===0?1:-1;
  const bounce=active?sway*(rush?5:1.4):0;
  if(focus){
    oval(x,y,27*size+4,32*size+4,'#fffac67a',5,ink);
    oval(x,y,27*size,32*size,'#fffac644',4,paper);
  }
  if(!shot&&a.eliminated){
    begin(x,y,size);
    line(-12,21,-12,-19,ink,3);
    path('M-12 -21L15 -17 12 8 -12 9Z','#503968',3);
    text(n,0,-5,15,paper,23);end();return;
  }
  begin(x,y,size);
  if(!active)c.globalAlpha=.79;
  if(!shot)oval(0,23,14,3,'#37216a55');
  const spin=shot?.reason==='rubber'?2:shot?.guard==='open' ? .13 : 1;
  const tilt=shot?sign*(.64*Math.sin(Math.PI*p.progress)+p.returning*tau*spin)*(1-(p.land??0)):0;
  begin(0,bounce,sign,1,tilt);
  const spread=shot?3:0;
  const loading=!!(p.loading||a.partner);
  const wave=loading||a.offerUntil>f.t||focus;
  const arm=shot?-10:wave?-24:sway*6-7;
  line(-2,-4,-14-spread,arm,ink,5);
  line(2,-4,13+spread,shot?-17:wave?-22:-5-sway*5,ink,5);
  line(-3,6,-8-spread,21+Math.min(0,bounce),ink,5);
  line(3,6,9+spread,21+Math.min(0,-bounce),ink,5);
  if(size>1.35||shot){
    dot(-14-spread,arm,4,hue,1.5);
    dot(13+spread,shot?-17:wave?-22:-5-sway*5,4,hue,1.5);
    oval(11+spread,21,5,3,hue,1.5);oval(-8-spread,21,5,3,hue,1.5);
  }
  dot(0,-13,12,ink);
  if(body==='hook'){
    path('M-11 -18C-9 -33 12 -30 11 -18Z',hue,2);
    rect(-14,-21,28,6,hue,2,2);
    if(size>1.2||shot)curve(-14,arm,-23,arm-6,-17,arm-10,mint,2,1);
  }else if(body==='fuse'){
    rect(-7,-28,14,8,hue,2,2);
    line(1,-28,6,-32,ink,2);
    star(7,-33,5+sway*1.2,brass,.3,6,1);
  }else if(body==='spring'){
    path('M-11 -19L7 -30H-7L12 -17',null,5,ink);
    path('M-11 -19L7 -30H-7L12 -17',null,2,hue);
    rect(-11,-21,22,5,hue,1,2);
  }else{
    path('M-11 -15C-14 -32 16 -31 12 -15Z',hue,2);
    line(-7,-21,-2,-23,paper,2);
  }
  dot(2,-11,2,paper);dot(8,-11,2,paper);
  end();
  // Keep the race number upright even when the body spins.
  rect(-14,-5,28,20,active?paper:'#cfb6c9',2.4,4);
  text(n,0,6,17,ink,24);
  if(a.net)curve(-12,16,0,27,13,16,mint,4,1);
  if(a.ticket)star(11,-7,5,gold,0,5,1);
  if(!shot&&active&&a.remaining===1){
    dot(-12,-12,4,brass,1.5);
    line(-12,-12,-12,-8,ink,1);
  }
  if(!shot&&(a.offerUntil>f.t||a.partner)){
    dot(13,-22,8,ink,1);
    text(a.partner??'+',13,-21,11,mint,15);
  }
  if(!active){
    rect(-11,13,22,4,ink,0,2);rect(-8,14,16,2,paper);
  }
  end();
}
