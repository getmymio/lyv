// Small articulated figures for the farm board. X runs across the board,
// Y toward the camera and Z up. All parts share the world's instance buffers.
const sides=[-1,1],tau=Math.PI*2;
const ink='#281e2d',cream='#fff2cb',snow='#fff7e8',gold='#ffbc3d',leather='#6e3924';
const leaf='#458a35',lime='#a9d84a',pine='#23663c';
const tones=['#e99462','#ffbd82','#985037','#ffc48b','#b86b44','#d98d55'];
const hair=['#522d28','#77392a','#322635','#bd5d37','#915233','#472331'];
const jobs={
  baker:     ['#d84832',snow,1],
  merchant:  ['#158d8a','#4e4891',2],
  innkeeper: ['#176440','#d38b44',3],
  smith:     ['#565570','#86442b',4],
  keeper:    ['#354585','#202448',5]
};
// NPC uniform, overalls and complexion. A viewer always keeps their own colours.
const trades={
  grower:   ['#ffca56','#195849',2],
  rancher:  ['#e94d31','#453545',4],
  miller:   ['#569ccc','#fbe4b8',3],
  beekeeper:[snow,'#db7c1e',5],
  angler:   ['#f7aa23','#135773',0],
  courier:  ['#d83246','#283858',1],
  shepherd: ['#874ca5','#61344d',5],
  orchard:  ['#78b944','#803346',2]
};
const coats={
  cow:  [1,'#fff7df',ink,'#e9a48f'],
  horse:[1.05,'#b3542c','#502126','#714036'],
  goat: [.79,'#efd2a1','#914632','#c17d56'],
  pig:  [.76,'#fe9888','#d75b66','#ffb2a8'],
  sheep:[.77,'#fff6dc','#513c43','#ac7666']
};
const crops=['grain','corn','carrot','cabbage','berry','tomato','pumpkin'];
const birds=['hen','duck','rooster','chick'];

// At broadcast size the crown and brim are the largest visible colour blocks.
function workHat({o,s,cyl},trade){
  switch(trade){
    case 'grower':
      cyl(0,-2.8,28.6,11.4,1.8,'#ffda6c');
      cyl(0,-2.8,30,8,5.3,'#419548',.7);
      cyl(0,-2.8,30,8.2,1.9,pine);
      o(-4,-3,35.4,3.4,1.6,1.6,lime,.55);
      break;
    case 'rancher':
      o(0,-2.8,29.4,12,9.8,1.7,'#91401e');
      for(const a of sides)o(a*10,-3,30.6,2.6,7,2.1,'#b45629');
      cyl(0,-2.8,29.8,7.1,6.1,'#ac542b',.82);
      cyl(0,-2.8,30,7.45,2.25,'#542823');
      s(0,4.3,31.2,1.75,gold);
      break;
    case 'miller':
      o(0,-2,30.1,9.4,8.7,5.2,'#316b9d');
      o(0,3,29.4,7.9,4.2,1.8,'#1f415c');
      o(-2.6,-2,34.3,5.6,5.6,1.8,'#6eafd4');
      s(-.4,-2,36,1.45,cream);
      break;
    case 'beekeeper':
      for(const a of sides)o(a*8.45,0,22.8,2.3,6.8,7.1,snow);
      cyl(0,-2.4,28.7,11,2.1,cream);
      cyl(0,-2.4,30.5,7.5,5.6,gold,.83);
      cyl(0,-2.4,32.4,7.3,1.7,ink,.97);
      o(0,-2.4,36,6.4,6.4,1.6,snow);
      break;
    case 'angler':
      cyl(0,-2.7,28.8,11,2.75,'#137779',.78);
      cyl(0,-2.7,31.5,8.6,4.3,'#29b4aa',.76);
      for(const a of sides)s(a*6.7,2.2,32.4,1,gold);
      s(-7,1,34,2.4,'#ff6335');
      break;
    case 'courier':
      o(0,3,29,8.5,4.8,1.7,ink);
      cyl(0,-2,29,8.35,4.85,'#bd243d',1.1);
      o(0,-2,33.6,9.5,9.5,2.33,'#f0454f');
      s(0,6.75,31.9,2.25,gold);
      break;
    case 'shepherd':
      o(0,-2,30.8,8.9,8.9,6.95,'#884496');
      for(let j=0;j<9;j++){
        const a=tau*j/9;
        s(7.5*Math.cos(a),-1.8+6.1*Math.sin(a),29.6,2.75,cream);
      }
      s(-2,-3.4,37.1,3.05,snow);
      break;
    case 'orchard':
      o(0,-2,29,9,8.7,5.2,'#c93642');
      for(const a of sides)o(-7,-3+a*2.55,33,4.45,2.25,2.35,'#fa5352',a*.78);
      s(-6.1,-3.25,34,2.6,cream);
      break;
  }
}

// Eyes sit slightly above the midline so they remain visible at the 50° pitch.
// Each accessory belongs to the same moving part as the limb that holds it.
function person(t,kind,shirt,n,place,action,trade){
  const {o,s,b,rod,cyl,part,limb,pad}=t;
  const worker=kind==='farmer';
  const hand=worker&&Object.hasOwn(trades,trade);
  const [cloth,apron,look]=hand?trades[trade]:worker?[shirt,'#255078',n%6]:jobs[kind];
  const skin=tones[look],locks=kind==='smith'?ink:hair[look];
  pad(11);
  for(const a of sides){
    limb(a);
    o(3*a,0,5,2.7,2.8,4.5,apron);
    o(3.2*a,1.7,2,3.15,4.35,2,leather);
  }
  limb(0);
  o(0,.3,12,7.3,6.2,7.8,cloth);
  o(0,3.6,10.2,6.6,3.7,5.8,apron);
  if(worker){
    for(const a of sides){
      rod(a*4.4,4.1,16.6,a*3.1,7,12.4,1.04,apron);
      s(a*3.1,7.2,12.4,.92,gold);
    }
  }else{
    b(0,2.9,10,14,8,2.3,leather);
    b(0,7,10,3.5,1.4,2.6,gold);
  }
  // The face, fringe and hat nod as a unit. The brim recedes at the front.
  part('bob',()=>{
    o(0,-1,22.7,8.5,8.1,8.4,locks);
    o(0,2,22.3,7.7,7,7.8,skin);
    for(const a of sides){
      o(a*7,3,24.4,1.85,3.5,4.7,locks);
      o(a*3.3,7.83,25.2,1.26,1.15,1.57,ink);
      s(a*3.3-.3,8.6,26.07,.46,snow);
      o(a*4.55,7.7,22.85,1.55,.81,.85,'#dc6751');
    }
    o(0,8.75,23.6,1.1,1.1,.79,'#e9845c');
    if(hand){
      workHat(t,trade);
    }else if(worker){
      cyl(0,-2.8,28.6,11.35,1.8,'#ffc250');
      cyl(0,-2.8,30.3,7.5,4.9,'#f7a835',.75);
      cyl(0,-2.8,30.4,7.65,2,cloth);
      o(0,-3,35,5.75,5.75,.97,'#ffd268');
      if(n%3===0){
        o(-7,-1,32.8,2.95,1.35,1.7,snow);
        o(-7,-1,32.8,1.35,2.95,1.7,snow);
        s(-7,-1,34.42,1.25,'#ed7727');
      }
    }else if(kind==='baker'){
      cyl(0,-1.1,28.3,8,4,cream);
      for(const a of sides)o(5.1*a,-1,34.4,5.2,5.9,4.8,snow);
      s(0,.5,35.1,5.7,snow);
    }else if(kind==='merchant'){
      o(0,-2.4,29.3,9,8.78,5.55,gold);
      o(0,3.6,29.6,8,3.5,1.7,'#ffda54');
      o(-8,-3,31,4.4,1.8,2.5,'#ffcb29',.54);
      o(-8,0,31,4.4,1.8,2.5,'#ffba21',-.65);
      s(-7,.4,31.6,2.1,'#df722c');
    }else if(kind==='innkeeper'){
      for(let j=0;j<7;j++){
        const a=tau*j/7;
        s(6*Math.cos(a),-1.45+5.5*Math.sin(a),29.5,4.22,j%2?'#ab4228':'#d65d2c');
      }
      s(0,-5,33.25,5.4,'#cb5127');
      s(-6,2,32.2,2.85,cream);s(-6,2,34.4,1.65,gold);
    }else if(kind==='smith'){
      o(0,6,19.7,6.55,3.5,4.5,ink);
      for(const a of sides)o(a*2.65,8.8,22,3.4,1.8,1.6,'#492f2c');
      cyl(0,-2,28.3,9,3,'#b63736');
      for(const a of sides){
        s(a*3.7,1.7,31.8,3.65,leather);
        s(a*3.7,2.7,33.2,2.4,'#67cbd0');
      }
    }else{
      // Bell keeper's blue cowl and a small sun clasp.
      o(0,-4,27.2,10.5,9.5,9,apron);
      o(0,2,29.7,9.3,4.7,2.9,cloth);
      s(0,4.6,32,2.35,gold);
    }
  });
  for(const a of sides){
    limb(-a);
    o(7*a,.7,14.15,3.4,3.7,4.25,cloth);
    part('step',()=>{
      o(8.4*a,4.45,12.9,2.7,3.6,2.9,cream);
      s(9*a,6.2,12,2.64,skin);
      // Only a viewer can farm. All villagers have empty hands, including
      // the shopkeepers who accept deliveries through chat.
      if(a===1&&worker&&!hand){
        if(action==='water'){
          cyl(11,7,8,3.8,6.4,'#247697');
          cyl(11,7,13.8,4.1,1.2,'#8fdde3');
          rod(12,7,10,17.4,7,15.3,1.26,'#5bcada');
          o(17.4,7,15.3,1.34,2.1,2.1,'#b0eef4');
          s(18.5,7.5,12.2,.98,'#53d8f4');
        }else if(action==='reap'||action==='mulch'){
          o(10,7,10,5.15,4.24,3.47,'#bd6e32');
          cyl(10,7,11,4.85,1.34,'#f2ad53');
          for(const j of [-1,0,1])s(10+j*2.52,7,12.84,2.36,
            action==='mulch'?leather:j===1?lime:'#ff9825');
        }else if(place==='field'||!place){
          rod(8,7,9,13,6,22,.94,leather);
          b(13,6,21.6,6.6,2.4,3.4,'#b9d4cb');
        }else{
          cyl(10,6,7.5,3.6,5.6,'#b26737');
          cyl(10,6,12.3,3.8,1.2,'#f1b05a');
          o(10,6,13,3.4,3.3,1.4,place==='dairy'||place==='coop'?snow:lime);
        }
      }
    },a===1?0:Math.PI);
  }
  limb(0);
}

function grazer(t,kind){
  const {o,s,rod,part,pad}=t;
  const [,coat,spot,nose]=coats[kind];
  const pig=kind==='pig',horse=kind==='horse',sheep=kind==='sheep',goat=kind==='goat';
  const belly=pig?8.1:horse?12:10;
  const hoof=horse?'#37232a':'#493136';
  pad(13);
  // Pasterns are planted. The dark tips and staggered hooves stay distinct
  // when the camera looks down over the animal's back.
  for(const a of sides)for(const d of sides){
    const x=a*5.68+d*.5,y=d*3.7;
    o(x,y,belly*.49,1.85,1.76,belly*.5,sheep?spot:coat);
    o(x+.4,y,1.3,1.85,1.79,1.35,hoof);
  }
  o(0,0,belly,10.4,6.6,6.1,coat);
  if(kind==='cow'){
    o(-5,2,belly+3.4,4.45,3.73,2.51,spot);
    o(1,-3,belly+4,4.66,3.1,2.46,spot);
    o(2,5.34,belly+.82,3.15,1.53,3.55,spot);
    o(-2,1,belly-4.92,3.6,4.2,2.4,'#ffb1a0');
  }else if(sheep){
    for(let i=0;i<8;i++){
      const a=tau*i/8;
      s(6.25*Math.cos(a),4.08*Math.sin(a),belly+1.25,4.46,i%2?snow:coat);
    }
    for(const a of sides)s(a*3,0,belly+4,4.3,snow);
  }else if(horse){
    o(6.92,0,belly+4.4,4.65,4.38,7.4,coat);
    o(5.7,0,belly+8.1,3.65,3.75,5.6,spot);
    o(-2,0,belly+4.16,5.44,6.3,2.5,'#642c1f');
    o(-2,0,belly+5.6,5.28,5.42,1.8,'#c07537');
  }else if(goat){
    o(-4,-1.85,belly+2.7,5.5,5.2,3.8,spot);
    o(6.8,0,belly+2.6,5,5,6,coat);
    s(7.6,4,belly-2.6,2,gold);
  }else{
    o(-4.2,-3.6,belly+3.85,3.18,2.83,1.96,'#f47571');
  }
  part('tail',()=>{
    if(pig){
      rod(-8,0,belly+1,-12,0,belly+4,1.02,spot);
      rod(-12,0,belly+4,-11,2,belly+5.7,.95,spot);
      s(-10.25,2,belly+5,1,spot);
    }else if(horse){
      o(-10,-.5,belly-1.8,3.2,2.49,6.4,spot);
      o(-12.2,0,belly-5,2.4,2.5,4.7,spot);
    }else if(sheep||goat){
      s(-9.1,0,belly+1.8,2.8,snow);
    }else{
      rod(-8,0,belly+2,-11,0,belly-3,.81,cream);
      o(-11,0,belly-4.8,1.62,1.42,2.65,ink);
    }
  });
  part('bob',()=>{
    const x=horse?10.6:9.8,z=belly+(horse?7.7:pig?.6:3.2);
    const mask=sheep?spot:coat;
    o(x,0,z,horse?4.6:5.4,5.7,6.1,mask);
    if(kind==='cow')o(x,.7,z+3.2,3.7,4.5,3.1,spot);
    if(horse)o(x+.45,0,z+4.65,3.1,3.8,2.2,spot);
    if(goat)o(x+3,0,z-4.5,1.79,2.15,4.17,snow);
    if(sheep)for(const side of sides)s(x-1,side*1.8,z+4.5,2.84,snow);
    for(const a of sides){
      if(goat||kind==='cow'){
        const reach=goat?9:6.1;
        rod(x-1,a*2.25,z+3.8,x-(goat?5:2),a*(goat?3.1:5),z+reach,1.19,goat?leather:'#ffca75');
      }
      if(horse||pig){
        o(x-1.6,a*3.6,z+4.45,1.86,1.85,pig?2.65:3.1,pig?spot:coat);
      }else{
        o(x-1,a*5.1,z+2,2.15,3.36,1.56,spot,a*.55);
      }
      s(x+3.3,a*3.78,z+2.4,1.16,ink);
      s(x+3.85,a*4.23,z+3,.39,snow);
    }
    if(horse||goat)o(x+3,0,z+2.55,1.65,1.27,2.95,cream);
    const tip=x+(horse?5.5:4.54);
    o(tip,0,z-1,horse?3.6:2.8,pig?3.7:4.27,2.9,nose);
    for(const a of sides)s(tip+2,a*1.66,z+.43,.75,pig?'#8d3646':ink);
  });
}

function poultry(t,kind){
  const {o,s,rod,pad,part}=t;
  const duck=kind==='duck',cock=kind==='rooster',tiny=kind==='chick';
  const body=duck?'#c89865':cock?'#ac401b':tiny?'#ffcd27':snow;
  const plumage=cock?'#204e4d':duck?'#724133':tiny?'#ffab22':'#ebd4aa';
  const bill='#ff8c12';
  pad(6.9);
  for(const a of sides){
    rod(.65,1.6*a,.3,.35,1.65*a,4.5,.77,bill);
    o(1.36,1.6*a,.55,1.7,.94,.53,bill);
  }
  o(0,0,5.55,5.43,4.25,4.17,body);
  if(!tiny){
    o(-4.8,0,7.95,2.2,2.38,cock?4.23:2.56,plumage);
    if(cock)o(-6.7,0,8.66,1.75,1.74,3.76,'#183747');
  }
  for(const a of sides)part('wing',()=>{
    o(-.91,a*3.4,6.5,3.6,1.53,2.71,plumage,a*.36);
  });
  part('peck',()=>{
    if(duck)s(3.15,0,8.4,2.69,snow);
    s(3.54,0,10.03,3.56,duck?'#0a805d':body);
    o(6.75,0,9.15,duck?2.66:1.86,duck?2.25:1.37,duck?.91:1.04,bill);
    for(const a of sides)s(5.34,a*2.59,11.04,.72,ink);
    if(!tiny&&!duck){
      for(let i=0;i<3;i++)o(1.72+1.65*i,0,13.3,1.32,1.2,(i===1?2.07:1.38)+(cock?.82:0),'#ed2527');
      o(5.37,0,7.94,1.18,1.35,1.96,'#ce2121');
    }
  });
}

function bunny(t){
  const {o,s,part,pad}=t;
  pad(6.7);
  s(-2,0,5.3,5,snow);s(-6,0,5.8,2.56,cream);
  for(const a of sides){
    o(-2,a*2.87,2,3.61,1.9,2,cream);
    o(3.9,a*1.91,1.3,2.27,1.34,1.32,snow);
  }
  part('bob',()=>{
    s(3,0,7.3,4.82,snow);
    for(const a of sides){
      s(6.3,a*2.75,8.7,.98,ink);
      o(1,a*2.4,14,1.73,1.59,4.93,cream);
      o(2.1,a*2.65,14.15,.85,1.04,3.7,'#fb9c98');
    }
    s(7.25,0,6.73,.83,'#c85951');
  });
}

function bee({o,s,part}){
  part('bob',()=>{
    o(0,0,7,3.9,2.35,2.46,'#ffb718');
    o(-1,0,7,1.08,2.55,2.68,ink);
    s(2.32,0,7,2.05,ink);
  });
  for(const a of sides)part('wing',()=>o(-.35,a*2.44,8.81,1.81,2.28,.94,'#bdf1ee',a*.52));
}

// All planting stages use the same root position. Young plants put out their
// first leaves before the produce fills in and changes colour at harvest.
function vegetable(t,kind,age){
  const {g,rod,part,pad}=t;
  pad(5.4);
  const ripe=age>=1,fruit=age>=.52;
  const foliage=ripe?lime:'#7bc24c';
  if(kind==='grain'){
    for(const i of [-1,0,1]){
      const x=i*3,y=i===0?-1:1,z=i===0?13:10;
      rod(x*.58,y,0,x,y,z,.68,ripe?'#e4a240':'#78ac48');
      part('sway',()=>g(x,y,z,1.7,1.54,3.7,ripe?i===0?'#ffeb80':'#ffc044':foliage));
    }
    return;
  }
  if(kind==='corn'){
    rod(0,0,0,0,0,15,1,leaf);
    for(const a of sides)g(a*2,0,5,2,3.1,4,leaf,a*.44);
    part('sway',()=>{
      g(-1.95,0,10,1.8,2.45,4.2,foliage);
      if(fruit)g(1.23,1,11,2.25,2.4,4.5,ripe?'#ffba16':'#d3ed73');
      g(0,0,15,1.55,1.45,2.21,ripe?'#ffd672':lime);
    });
    return;
  }
  if(kind==='carrot'){
    if(fruit)g(0,0,1.5,3.45,3.42,4.18,ripe?'#ff6614':'#e39d48');
    part('sway',()=>{
      for(const a of sides)g(1.55*a,0,6,2.84,1.96,3.49,leaf,a*.68);
      g(0,0,8,1.92,2.05,3.98,foliage);
    });
    return;
  }
  if(kind==='cabbage'){
    for(let j=0;j<4;j++){
      const a=tau*j/4;
      g(Math.cos(a)*2.93,Math.sin(a)*2.93,3.39,2.57,3.75,3.58,j%2?leaf:'#488b46',a);
    }
    g(0,0,5,4.6,4.5,4.78,foliage);
    g(-1.4,-1,7.64,2.87,2.2,2.47,ripe?'#ddfb88':'#a7d165');
    return;
  }
  if(kind==='pumpkin'){
    for(const a of sides)g(3*a,-1,2.67,4.1,3.71,1.8,leaf,a*.5);
    if(fruit){
      for(const i of [-1,0,1])g(2.94*i,0,4.3,3.23,4.83,i?4.35:5,ripe?(i?'#ff7213':'#ff9c17'):foliage);
      rod(.42,0,8,-.46,0,11,1.27,'#5e6d27');
    }
    return;
  }
  const vine=kind==='tomato',h=vine?8.41:4.1;
  if(vine)rod(-1,0,0,-1,0,12,.91,pine);
  for(const a of sides)g(a*2,0,h*.63,3.7,3,2.7,leaf,a*.64);
  part('sway',()=>{
    g(0,-.42,h+1.35,4,3.88,2.54,foliage);
    if(!fruit)return;
    for(const a of sides)g(a*2.47,2.38,h+(a<0?.85:-1.55),vine?2.89:2.04,2.36,2.53,ripe?(vine?'#f63321':'#e61747'):cream);
    g(.7,-1.66,h+3.68,2.42,2.24,2.31,ripe?'#ff4c33':cream);
  });
}

export function farmModels({local,cylinder,motion,blob,beam,limb=()=>{}}){
  const sin=Math.sin(50*Math.PI/180);
  return function draw(type,x,y,k=1,c='#ef643f',z=0,r=0,meta=null){
    if(!type.startsWith('farm:'))return false;
    const kind=type==='farm:chapel'?'keeper':type==='farm:strawberry'?'berry':type.slice(5);
    const personModel=kind==='farmer'||Object.hasOwn(jobs,kind);
    const crop=crops.includes(kind),animal=Object.hasOwn(coats,kind),bird=birds.includes(kind);
    if(!personModel&&!crop&&!animal&&!bird&&kind!=='rabbit'&&kind!=='bee')return false;
    const n=Number(meta?.n)||0;
    const phase=n?n*2.4:(x*.17+y*.39)%tau;
    const age=Math.max(0,Math.min(1,meta?.growth??1));
    if(crop)k*=.34+.66*age;
    else if(!personModel){
      if(animal)k*=coats[kind][0];
      if(kind==='chick')k*=.61;
      r+=Math.cos(r)*.49;
    }
    const u=k*Math.cos(r),v=k*Math.sin(r);
    const X=(a,b)=>x+a*u-b*v,Y=(a,b)=>y+(a*v+b*u)*sin,Z=t=>z+t*k;
    const shape=id=>(a,b,t,w,d,h,col,angle=0)=>local(id,X(a,b),Y(a,b),Z(t),w*k,h*k,d*k,col,undefined,r+angle);
    // Hooves, buttons, eyes and fruit use the 36-triangle silhouette.
    // Keep the higher-resolution curves for the large head and body masses.
    const oval=shape('ball'),g=shape('gem'),b=shape('box');
    const o=(a,b,t,w,d,h,col,angle)=>(Math.max(w,d,h)<=2.75?g:oval)(a,b,t,w,d,h,col,angle);
    const part=(kind,draw,offset=0)=>motion?motion(kind,phase+offset,draw):draw();
    const t={
      o,g,b,part,limb,
      pad:radius=>blob?.(x,y,z,radius*k),
      s:(a,b,t,r,col)=>o(a,b,t,r,r,r,col),
      cyl:(a,b,t,r,h,col,ratio=1)=>cylinder(X(a,b),Y(a,b),Z(t),r*k,h*k,col,12,r*k*ratio),
      rod:(a,b,t,a2,b2,t2,r,col)=>beam?beam(X(a,b),Y(a,b),Z(t),X(a2,b2),Y(a2,b2),Z(t2),r*k,col):
        o((a+a2)*.5,(b+b2)*.5,(t+t2)*.5,r,r,Math.max(r,Math.abs(t-t2)*.5),col)
    };
    if(personModel)person(t,kind,c,n,meta?.place,meta?.action,meta?.trade);
    else if(animal)grazer(t,kind);
    else if(bird)poultry(t,kind);
    else if(kind==='rabbit')bunny(t);
    else if(kind==='bee')bee(t);
    else vegetable(t,kind,age);
    return true;
  };
}
