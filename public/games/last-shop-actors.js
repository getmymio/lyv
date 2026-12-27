// Hand-painted miniatures. The rig uses 100 units from the ground to the
// crown. Each attachment is painted just once, around its actual joint.
const dyes={
  forge:['#ffecab','#ffad52','#d14f21','#792434','#36172c'],
  ward: ['#dfffff','#71ceff','#2870ba','#193567','#161e3b'],
  brew: ['#ebffba','#75edb4','#198976','#10505a','#132739'],
  rune: ['#ffe6ff','#cb9bff','#8041c1','#422362','#231732']
};
const skins=[
  ['#ffedc6','#f8b782','#b7543a','#653036'],
  ['#ffd29b','#d6804e','#884034','#512238'],
  ['#f5a469','#a75132','#622535','#361c31'],
  ['#ffeecc','#efad82','#c96647','#7a3537']
];
const locks=[
  ['#ffde80','#e67230','#892a2b','#411933'],['#aeb2d1','#494256','#312036','#140f23'],
  ['#fff4a9','#ffbc60','#ac5b33','#642534'],['#fffce5','#d2d4de','#8580aa','#342443'],
  ['#ffc487','#a94d2f','#682b2b','#36182a'],['#ffd5b1','#c4556c','#7c2545','#421429']
];
const ink='#110f20',brass=['#ffffd5','#ffda70','#a55923','#5a2823','#ffbf54'];
const steel=['#fff9d5','#ccedff','#5776a0','#1d3155','#12203f','#70b5cd'];
const leather=['#eb9b4f','#90412a','#461f27','#201428'];
const tau=2*Math.PI;
const sprites=new Map();
let atlas,left=0,top=0,row=0;

// The atlas is shared by jobs and actions. No row or name from chat is
// used as a cache key. Changing a job simply changes the fitted parts.
function makeSprite(key,x,y,w,h,paint){
  if(sprites.has(key))return sprites.get(key);
  if(!atlas){
    atlas=document.createElement('canvas');
    atlas.width=atlas.height=1024;
  }
  if(left+w>atlas.width){top+=row;left=row=0;}
  const c=atlas.getContext('2d',{willReadFrequently:true}),sx=left,sy=top;
  left+=w;row=Math.max(row,h);
  c.save();
  c.beginPath();c.rect(sx+1,sy+1,w-2,h-2);c.clip();
  c.translate(sx-x,sy-y);c.lineJoin=c.lineCap='round';
  function band(x1,y1,x2,y2,colors){
    const grad=c.createLinearGradient(x1,y1,x2,y2);
    colors.forEach((v,i)=>grad.addColorStop(i/(colors.length-1),v));
    return grad;
  }
  function path(data,fill,stroke,width=1.7){
    const p=new Path2D(data);
    if(fill){c.fillStyle=fill;c.fill(p);}
    if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke(p);}
  }
  function dot(u,v,rx,ry,fill){
    c.fillStyle=fill;c.beginPath();c.ellipse(u,v,rx,ry,0,0,tau);c.fill();
  }
  function glow(u,v,r,color){
    const light=c.createRadialGradient(u,v,0,u,v,r);
    light.addColorStop(0,color);light.addColorStop(1,color.slice(0,7)+'00');
    dot(u,v,r,r,light);
  }
  paint({c,band,path,dot,glow});
  c.restore();
  const sprite=(ctx,u,v,angle=0,scaleX=1,scaleY=1)=>{
    ctx.save();ctx.translate(u,v);
    if(angle)ctx.rotate(angle);
    if(scaleX!==1||scaleY!==1)ctx.scale(scaleX,scaleY);
    ctx.drawImage(atlas,sx,sy,w,h,x,y,w,h);ctx.restore();
  };
  sprites.set(key,sprite);
  return sprite;
}

function head(job,style){
  return makeSprite('head'+job+style,-42,-59,85,74,({path:p,band:b,dot:d,glow})=>{
    const dye=dyes[job],skin=skins[style%4],hair=locks[(style*5)%6];
    const trim=b(-9,-31,13,-1,brass);
    const accent=['#00c9de','#ff935a','#ff669a','#ffd36b','#7ee8bb','#c7b3ff'][style%6];
    const fabric=b(-19,-42,14,-1,dye),metal=b(-14,-37,15,-5,steel);
    const quiff=b(-15,-39,5,-3,hair);
    if(job==='ward'){
      // A narrow visor and overlapping cheek pieces leave the eyes in shadow.
      p('M-7 -35 Q-12 -49 -30 -32 Q-26 -42 -18 -43 L-27 -42 Q-15 -56 -2 -46 L4 -38Z',b(-15,-49,-13,-33,['#fffeed',accent,dye[3],dye[4]]),ink,2.4);
      p('M-23 -44 Q-10 -53 -3 -43 Q-11 -48 -23 -44',dye[0]);
      p('M-7 -35 L-8 -42 L0 -44 L2 -35',trim,ink);
      p('M-21 -12 Q-21 -36 -6 -39 Q17 -44 20 -21 L21 -5 L8 4 L-9 0 L-19 -3Z',metal,ink,3);
      p('M-21 -18 Q-19 -38 -2 -38 Q-15 -31 -12 -17',b(-17,-33,-8,-15,dye));
      p('M-16 -20 Q-15 -36 0 -38 M-17 -23L-10 -23',null,'#fffce3',2.2);
      p('M-6 -19 L11 -16 L21 -21 L21 -10 L10 -6 L-5 -10Z',ink);
      p('M-4 -17 L8 -14 L8 -11 L0 -12 M14 -14 L20 -17 L19 -13 L14 -11',dye[1]);
      glow(9,-14,10,'#88e9ff77');
      p('M-7 -11 L10 -8 L21 -13 L19 -3 L9 4 L-7 -1Z',metal,ink);
      p('M11 -9 L20 -12 L18 -3 L10 3Z','#1a2d51');
      p('M-21 -20 L-8 -24 L11 -20 L21 -24 L22 -20 L11 -15 L-7 -19 L-18 -15Z',trim,ink,1.1);
      p('M-11 -23 L-5 -17 L-7 -2 L-15 3 L-17 -15Z',metal,ink);
      p('M-12 -21 L-13 -3 M11 -33 L11 -20',null,'#ffffdf',1.5);
      p('M5 -36 L10 -40 L13 -18 L10 -9 L7 -17Z',trim);
      if(style%3===2){
        p('M-10 -31 Q-23 -28 -25 -44 Q-31 -26 -14 -20Z',b(-26,-40,-16,-21,brass),ink,1.5);
        p('M7 -33 L12 -36 L16 -30 L10 -24Z',accent,ink,1.3);
      }
      p('M-2 -8 L-2 -5 M2 -7 L2 -3 M6 -6 L6 -2',null,ink,1.8);
      d(-11,-14,2.6,2.6,trim);d(-12,-15,1,1,'#fff');
      if(style%2)p('M-15 -15 L-30 -28 L-27 -18 L-31 -19 Q-28 -7 -15 -10Z',b(-25,-25,-18,-8,brass),ink);
      return;
    }
    if(job==='brew'){
      p('M16 -11 Q17 -28 3 -39 L-30 -43 Q-20 -36 -26 -23 Q-28 1 -9 6 L17 1Z',fabric,ink,3);
      p('M-26 -40 Q-5 -41 7 -33 Q-10 -37 -22 -33','#cdffc7');
    }else{
      p('M-14 -28 Q-30 -18 -19 1 L-25 7 Q-9 9 4 -5 L14 -29Z',quiff,ink,2);
    }
    p('M-16 -22 Q-15 -38 9 -31 Q21 -28 19 -15 L21 -11 L17 -9 Q15 4 -1 0 L-12 -5Z',
      b(8,-24,16,-1,skin),ink,2);
    p('M-10 -12 L-21 -18 Q-19 -5 -8 -5Z',b(-19,-17,-12,-4,skin),ink);
    p('M-12 -29 Q0 -34 15 -25 L17 -18 L11 -22 L4 -18 L7 -24 L-4 -19 L-9 -7 Q-20 -16 -12 -29',quiff);
    d(2,-13,2.9,4.1,ink);d(15,-14,2,3.4,ink);
    d(1,-14,1,1.4,'#fff8e6');d(14.3,-15,.8,1,'#fff8e6');
    p('M-3 -18 L5 -17 M13 -18 L17 -20',null,hair[3],2.1);
    p('M8 -12 L11 -9 L7 -9',skin[0]);d(-3,-9,3,1.5,'#ee5f425c');
    if(job==='forge'){
      // Copper goggles sit above the eyebrows rather than covering the face.
      p('M-17 -9 Q-27 -13 -24 -28 L-29 -27 L-19 -36 L-20 -42 L-9 -39 L0 -46 L1 -41 L15 -43 L11 -38 Q23 -36 20 -23 L-7 -22Z',quiff,ink,2.5);
      p('M-22 -31 L-16 -37 L-11 -32 L-3 -40 L-6 -33 L7 -38 Q0 -29 -13 -28Z',hair[1]);
      p('M-23 -24 L20 -30 L21 -24 L-20 -15Z',leather[2],ink);
      for(const x of [1,16]){
        d(x,-26,8,8,ink);d(x,-26,6.8,6.8,b(x-7,-31,x+6,-18,brass));
        d(x,-26,4.9,4.9,b(x,-31,x,-21,['#edfff6','#539aad','#243352','#ffe791']));
        d(x-2,-28,2.2,1.2,'white');
      }
      if(style%3!==0){
        p('M-7 -12 L0 -7 Q9 -11 18 -8 L16 1 L11 6 L7 3 L5 8 L-7 2 L-13 -7Z',b(6,-12,6,8,hair),ink,1.4);
        p('M-3 -4 L5 -8 L9 -6 L17 -8 L17 -4 L10 -5 L4 -3Z',hair[1]);
      }
    }else if(job==='brew'){
      p('M-20 -12 Q-23 -34 -7 -39 Q11 -43 21 -19 L9 -25 L-1 -23 L-10 -12 L-10 0Z',fabric,ink,1.9);
      p('M-11 -1 Q-13 -28 10 -26 L20 -20',null,'#ffd975',2.1);
      p('M-14 -20 Q-31 -16 -25 -29 Q-17 -28 -14 -20 M-14 -24 Q-18 -39 -9 -41 Q-4 -33 -14 -24',
        b(-13,-43,-14,-22,['#fff5a9','#92d561','#147e58']),ink,1.2);
      if(style%3===0)p('M-20 -24 Q-31 -24 -31 -16 Q-26 -13 -18 -16 Q-11 -13 -10 -18 Q-13 -26 -20 -24Z',accent,ink,1.1);
      if(style%3===1)p('M-16 -18 Q-34 -25 -30 -42 Q-20 -43 -16 -18Z',b(-29,-41,-15,-25,['#fff7cc',accent,dye[3]]),ink,1.2);
      d(-14,-22,3.4,3.4,accent);d(-15,-23,1.6,1.6,'#fffac1');
      p('M-17 -12 Q-8 -6 1 -6 L17 -7 L12 0 L-6 3Z',b(-8,-10,5,3,dye));
    }else{
      p('M-33 -19 Q-28 -33 -4 -35 Q23 -34 34 -24 Q21 -18 -4 -19 Q-25 -16 -33 -19Z',fabric,ink,2.5);
      p('M-25 -29 L-17 -43 Q-17 -48 -29 -46 Q-8 -59 4 -47 L19 -30 Q-3 -19 -25 -29Z',b(-15,-53,3,-26,dye),ink,2.2);
      p('M-25 -28 Q-6 -30 16 -36 L21 -29 Q-7 -23 -25 -25Z',trim,ink,1);
      p('M-32 -20 Q-22 -24 0 -24 L32 -25',null,dye[1],1.9);
      p('M3 -31 L9 -38 L15 -32 L10 -25Z',dye[0],ink,1.3);
      d(9,-32,2.7,3.5,accent);d(-28,-46,2.7,2.7,'#ffe587');
      if(style%2){
        p('M-6 -45 L-3 -40 L2 -38 L-3 -37 L-6 -32 L-8 -37 L-13 -39 L-8 -40Z','#fff5bc');
        p('M-27 -42 Q-27 -36 -37 -28 L-30 -27Z',accent,ink,1.2);
      }else{
        p('M-12 -28 Q-16 -53 -25 -52 L-22 -39Z',b(-25,-52,-18,-30,['#ffefb6',accent,dye[2]]),ink,1.2);
      }
      p('M-13 -7 Q-1 -3 18 -7 L15 0 L7 4 L-8 1Z',b(-3,-10,4,3,dye));
    }
    d(-12,-5,1.8,2.6,'#ffce63');
  });
}


// The cape, torso, hands and the four tools share sockets at the hips,
// shoulders and palms. Small overlaps keep joints hidden through the swing.
const clothes=new Map();
function outfit(job,variant){
  const key=job+variant;
  if(clothes.has(key))return clothes.get(key);
  const dye=dyes[job];
  const boot=makeSprite('boot',-12,-24,33,30,({path:p,band:b})=>{
    p('M-7 -22 L6 -21 L7 -10 L15 -7 L17 -2 L6 1 L-8 0Z',b(-5,-17,4,0,leather),ink,2.4);
    p('M-8 -17 L6 -16 L7 -10 L-9 -11Z',b(-7,-17,8,-11,brass),ink,1);
    p('M2 -6 L8 -8 L14 -6 L15 -4 L6 -3Z',b(4,-9,9,-2,steel));
    p('M-6 -2 L-2 -2 L16 -3',null,ink,2.5);
  });
  const hem=makeSprite('cape'+job,-51,-38,69,63,({path:p,band:b})=>{
    p('M-7 -33 Q-20 -27 -25 -8 L-44 14 L-32 13 L-37 20 L-6 14 L6 -12Z',b(-29,-28,-6,17,dye),ink,2.8);
    p('M-22 -14 L-22 0 L-37 10 L-27 0 M-19 2 L-12 -11 L-13 11 L-31 16Z',dye[3]);
    p('M-41 12 L-32 12 L-35 18 L-16 13',null,'#e59648',2);
    p('M-32 2 L-20 -19 L-25 0',dye[1]);
  });
  const coat=makeSprite('coat'+key,-34,-38,70,58,({path:p,band:b,dot:d})=>{
    const trim=b(-17,-26,8,6,brass),enamel=b(-12,-27,13,4,dye);
    const chest=job==='ward'?b(-4,-20,0,1,steel):job==='forge'?b(-6,-27,2,6,leather):enamel;
    p('M-17 -18 Q-21 -32 -5 -32 Q19 -36 19 -18 L17 -3 L23 10 L4 15 L-20 11 L-15 -2Z',enamel,ink,2.7);
    p('M-18 8 L-5 11 L5 9 L9 12 L20 8',null,'#ffc067',2.2);
    p('M-12 -21 L0 -27 L13 -22 L18 -14 L14 -4 L2 7 L-12 0Z',chest,ink,1.4);
    p('M-15 -20 L9 -5 L15 -6 L-7 -23Z',b(-2,-23,-8,-10,leather),ink,1);
    p('M-5 -18 L7 -10 L12 -12 M-5 -9 L6 -2 L11 -7',null,'#fce4be86',1.6);
    p('M-16 -4 L4 0 L17 -4 L19 2 L2 6 L-17 3Z',leather[2],ink,1.8);
    p('M1 -2 L12 -3 L13 4 L3 6Z',trim,ink,1.3);
    d(8,1,2.4,2.4,dye[2]);
    p('M-23 -10 L-10 -8 L-11 4 L-21 3Z',b(-16,-10,-17,3,leather),ink,1.2);
    d(-16,-4,1.5,1.5,'#ffdc86');
    p('M-19 -21 Q-8 -36 18 -26 L17 -20 Q4 -13 -19 -21Z',enamel,ink,2);
    if(variant===2){
      p('M-16 -28 Q-25 -25 -25 -10 L-27 -20 L-21 -32 L-6 -30 L4 -23 L-11 -17Z',b(-17,-30,-8,-19,['#fffad3','#c6a279','#64424b']),ink,1.8);
    }
    if(variant===1){
      p('M-8 -10 L4 -22 L17 -16 L13 -5 L7 0Z',b(-2,-24,6,0,steel),ink,1.4);
      p('M-3 -14 L7 -8 L15 -14',null,trim,2.7);
    }
    d(5,-19,4,4,trim);d(5,-19,2.3,2.3,dye[0]);
  });
  const sleeve=makeSprite('arm'+job,-16,-15,35,47,({path:p,band:b})=>{
    p('M-8 -1 L6 -2 L7 23 L-6 23Z',b(-8,5,6,24,dye),ink,2);
    p('M-11 8 L8 9 L7 21 L-7 22Z',b(-7,12,8,18,leather),ink,1.4);
    p('M-13 3 Q-12 -15 2 -11 Q12 -9 13 4 L3 10 L-11 7Z',
      b(-11,-8,10,7,job==='ward'?steel:dye),ink,2.3);
    p('M-11 1 L2 6 L11 1 L12 5 L1 10 L-12 6Z',b(-11,1,11,7,brass));
    p('M-10 -2 Q-4 -11 3 -8',null,'#fff7c6',2);
  });
  const glove=makeSprite('glove',-13,-11,27,24,({path:p,band:b})=>{
    p('M-10 -6 L1 -7 L7 -4 L8 4 L3 8 L-9 6Z',b(-3,-7,3,7,leather),ink,2.1);
    p('M-7 -4 L3 -5 L7 -2 L-3 -1Z M-5 1 L5 0 L5 2 L-5 4Z',b(-7,-3,4,0,brass));
  });
  const gear=makeSprite('item'+key,-31,-76,68,110,({path:p,band:b,dot:d,glow})=>{
    const metal=b(-13,-48,15,-27,steel),trim=b(-14,-30,10,0,brass);
    const enamel=b(-10,-44,12,-16,dye);
    if(job!=='ward'){
      const end=job==='rune'?28:11;
      p(`M-3 -38 L3 -39 L3 ${end} L-3 ${end}Z`,b(-3,-38,4,-38,leather),ink,1.8);
      d(0,end,4,3.5,trim);
    }
    if(job==='forge'&&variant===2){
      p('M-6 -13 L-6 -51 L1 -67 L7 -46 L6 -13Z',metal,ink,2.7);
      p('M0 -58 L6 -46 L5 -13 L0 -17Z',enamel);
      p('M-5 -51 L0 -65 L-2 -20',null,'#fffbdc',2.5);
      p('M-16 -9 L-14 -17 L0 -13 L12 -16 L16 -10 L1 -7Z',trim,ink,2);
      d(0,-11,4,4,dye[0]);
    }else if(job==='forge'){
      p('M-19 -44 L-12 -49 L14 -45 L19 -39 L17 -26 L9 -23 L-13 -26 L-21 -31Z',metal,ink,2.9);
      p('M-17 -42 L-12 -46 L14 -43 L8 -38Z','#fff2bb');
      p('M-18 -42 L-11 -37 L-12 -26 L-19 -31Z',dye[3]);
      p('M-6 -47 L4 -46 L3 -24 L-7 -25Z',b(0,-48,1,-24,brass),ink,1.6);
      p('M-2 -41 L2 -36 L-2 -31 L-6 -36Z',dye[1]);
      p('M14 -41 L18 -37 L16 -28 L11 -26Z',dye[0]);
      glow(14,-31,16,'#ff882d80');
    }else if(job==='ward'){
      p('M-20 -20 L3 -31 L23 -19 Q24 10 5 21 Q-17 14 -20 -20Z',b(-19,-21,18,17,brass),ink,3);
      p('M-16 -17 L3 -26 L18 -17 Q19 5 5 16 Q-12 6 -16 -17Z',enamel,ink,1.6);
      p('M3 -25 L18 -17 L13 2 L5 15Z',b(2,-20,9,15,[dye[1],dye[2],dye[4]]));
      p('M-14 -13 L3 -6 L17 -15 L14 -7 L4 4 L-11 -5Z',trim);
      p('M3 -19 L11 -8 L4 8 L-4 -7Z',trim,ink);
      p('M3 -14 L7 -8 L4 1 L0 -7Z',dye[0]);
    }else if(job==='brew'){
      p('M-6 -36 L5 -36 L6 -26 Q24 -12 12 -1 Q0 5 -13 -1 Q-23 -16 -7 -26Z',
        b(-14,-24,16,-1,['#effffc','#72d4c4','#103947','#96fff2']),ink,2.8);
      p('M-13 -15 Q-5 -20 13 -15 Q18 1 0 -1 Q-14 1 -13 -15Z',b(0,-20,0,1,['#e3ffaf','#5cff8c','#049382','#85ffae']));
      p('M-9 -38 L7 -38 L8 -31 L-8 -30Z',b(-7,-37,8,-34,brass),ink,1.5);
      d(-9,-16,3,5,'#f5fff4');d(5,-10,2,2,'#e1ffad');glow(0,-11,23,'#89ff914d');
    }else{
      p('M-7 -35 L-16 -54 L-8 -49 L2 -33 L14 -53 L10 -32 L0 -22Z',trim,ink,2.4);
      glow(0,-49,26,'#b744ffaa');
      p('M0 -67 L11 -50 L0 -35 L-11 -50Z',enamel,ink,1.9);
      p('M0 -65 L-6 -50 L0 -38 L-1 -48 L8 -51Z','#fff5ff');
      p('M0 -64 L10 -51 L3 -50Z',dye[1]);d(0,-48,3,3,'#fff');
    }
  });
  const parcel=makeSprite('pack'+job,-19,-33,39,53,({path:p,band:b,dot:d})=>{
    p('M-12 -7 Q-15 -23 -10 -25 L6 -22 L13 -9Z',b(-11,-26,-3,-10,dye),ink,2.2);
    p('M-13 -11 L3 -15 L13 -9 L12 8 L-8 12Z',b(-7,-13,8,9,leather),ink,2.4);
    p('M-12 -11 L-9 -7 L12 -10 L11 -13Z M-6 -12 L-3 11 L2 10 L-1 -14Z',b(-6,-13,7,10,brass));
    d(1,-22,7.6,7.6,ink);d(1,-22,6,6,b(-4,-27,6,-19,dye));d(-1,-25,2,2,'#fff');
  });
  const result={boot,hem,coat,sleeve,glove,gear,parcel};
  clothes.set(key,result);
  return result;
}


// "phase" optionally locks a strike to a game event. Otherwise the workers
// keep slightly different rhythms, even if a whole bench starts together.
const rates={idle:.62,walk:2.02,work:.94,carry:1.78,attack:1.15,celebrate:1.5,down:0};
function smooth(value){
  const x=Math.max(0,Math.min(1,value));
  return x*x*(3-2*x);
}
function arm(c,kit,x,y,u,v,gear,angle){
  const dx=u-x,dy=v-y;
  kit.sleeve(c,x,y,Math.atan2(-dx,dy),1,Math.hypot(dx,dy)/22);
  if(gear)kit.gear(c,u,v,angle);
  kit.glove(c,u,v,angle);
}
export function drawKeeper(ctx,{id=1,job='forge',x,y,h,time=0,facing=1,action='idle',hero=false,phase}){
  if(!(h>0))return;
  if(!Object.hasOwn(rates,action))action='idle';
  if(!Object.hasOwn(dyes,job))job='forge';
  const n=Math.abs(Math.trunc(Number(id)||1)-1);
  const style=(n+Math.floor(n/4))%12;
  // Couple the two tool finishes to the twelve outfits. This bounds the
  // recurring work/carry cycle at 96 strips, even with all trades filled.
  const variant=hero?2:style%2;
  const kit=outfit(job,variant);
  const face=head(job,style);
  const cycle=phase??(time*(rates[action]||.6)*(1+(n%5)*.019)+n*.382);
  const t=action==='down'?0:cycle-Math.floor(cycle);
  const scale=h/100;
  ctx.save();
  ctx.translate(x,y);ctx.scale(scale*(facing<0?-1:1),scale);
  ctx.imageSmoothingEnabled=true;
  if(hero||h>50)pose(ctx,kit,face,job,action,hero,t);
  else paintWorker(ctx,kit,face,job,style,variant,action,t);
  ctx.restore();
}

function pose(ctx,kit,face,job,action,hero,t){
  const walk=action==='walk',carry=action==='carry',craft=action==='work';
  const moving=walk||carry,attack=action==='attack',win=action==='celebrate';
  const sway=Math.sin(t*tau),lift=Math.cos(t*tau);
  const force=attack||craft;
  const wind=force?smooth(t/.35)-smooth((t-.35)/.22):0;
  const strike=force?smooth((t-.41)/.18)-smooth((t-.64)/.34):0;
  const guard=job==='ward',brew=job==='brew',spell=job==='rune';
  const hop=win?Math.max(0,sway)*14:0;
  const drift=(moving?5:1.8)*sway;
  const bend=moving ? .14 : win ? -.1 : .04;
  const incline=bend+(attack ? .28 : .16)*strike-.15*wind;
  const bob=(moving?3*Math.abs(lift):sway*1.6)+4*strike-2*wind;
  const shadow=makeSprite('shadow',-47,-13,94,26,({c,glow})=>{
    c.scale(1,.26);glow(1,0,43,'#070514e0');glow(1,0,24,'#080410cc');
  });
  shadow(ctx,0,0,0,1-hop*.022,1);
  if(action==='down'){
    ctx.translate(-26,-21);ctx.rotate(1.27);ctx.scale(.8,.8);ctx.globalAlpha*=.8;
  }
  ctx.translate(0,-hop);
  // Heel contact alternates. The upright chest bobs while the planted boot
  // stays on the ground. The hem follows a fraction of a beat later.
  const stride=moving?(carry?10:15)*sway:0;
  const rise=moving?Math.max(0,lift)*8:0;
  const trail=moving?Math.max(0,-lift)*8:0;
  kit.hem(ctx,0,-26+bob,((moving ? .37 : .07)+incline+.09*lift),hero?1.16:1);
  kit.boot(ctx,8+stride+strike*4,-3-rise,-rise*.027);
  kit.boot(ctx,-9-stride,-trail,trail*.025);
  ctx.translate(0,-27+bob);ctx.rotate(incline);
  if(carry)kit.parcel(ctx,-23,-9,-.27);
  kit.coat(ctx,0,0);
  const rearX=win?-24:-16-drift*1.3+10*strike;
  const rearY=win?-38+sway*5:1-drift*.4;
  arm(ctx,kit,-15,-18,rearX,rearY,false,-.15);
  face(ctx,0,-23,-incline*.32+.037*sway,hero ? .92 : 1,hero ? .92 : 1);
  let u=27+drift*.55,v=-3+lift*1.3,angle=.31+sway*.08;
  if(win){
    u=27;v=-36+sway*4;angle=.39+.15*lift;
  }else if(carry){
    u=28;v=-10+lift;angle=.4;
  }else if(force){
    u=27+8*strike+2*wind;v=-6-24*wind+6*strike;
    angle=.42-.55*wind+(attack ? .80 : 1)*strike;
    if(guard){v=-5-7*strike-2*wind;angle=.05-.2*wind;}
    if(brew){v=-6-9*wind+lift;angle=.4*sway+.65*strike;}
    if(spell){v=-3-9*wind;angle=.19+.74*strike;}
  }
  if(guard){
    arm(ctx,kit,15,-19,u,v,false,angle);
    kit.gear(ctx,u,v,angle*.3);
  }else arm(ctx,kit,15,-19,u,v,true,angle);
}


// Small workers are supersampled before being reduced to broadcast scale.
// Give each active look a short strip populated one frame at a time. The
// bounded pool recycles the least recently seen look across job changes.
// Larger heroes retain smooth continuous motion and exact combat timing.
const strips=new Map();
const frameW=80,frameH=82,originX=27,originY=72;
function paintWorker(ctx,kit,face,job,style,variant,action,t){
  const count=action==='idle'?8:action==='down'?1:12;
  const frame=Math.floor(t*count)%count;
  const key=job+style+'-'+variant+action;
  let strip=strips.get(key);
  if(strip){
    strips.delete(key);
  }else if(strips.size>=104){
    const oldest=strips.keys().next().value;
    strip=strips.get(oldest);strips.delete(oldest);
    strip.painted=0;
  }else{
    const canvas=document.createElement('canvas');
    canvas.width=frameW*12;canvas.height=frameH;
    strip={sheet:canvas.getContext('2d',{willReadFrequently:true}),painted:0};
  }
  strips.set(key,strip);
  const offset=frame*frameW;
  if(!(strip.painted & (1<<frame))){
    const sheet=strip.sheet;
    sheet.save();
    sheet.clearRect(offset,0,frameW,frameH);
    sheet.beginPath();sheet.rect(offset,0,frameW,frameH);sheet.clip();
    sheet.translate(offset+originX,originY);
    sheet.scale(.5,.5);
    pose(sheet,kit,face,job,action,false,frame/count);
    sheet.restore();
    strip.painted|=1<<frame;
  }
  ctx.drawImage(strip.sheet.canvas,offset,0,frameW,frameH,-originX*2,-originY*2,frameW*2,frameH*2);
}

export function clearKeepers(){
  sprites.clear();clothes.clear();strips.clear();
  atlas=null;
  left=top=row=0;
}
