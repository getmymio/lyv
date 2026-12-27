// Native-resolution cutouts from original ink and watercolour sheets.
const portraits=[
  [[0,7,362,349],[376,6,338,350],[731,7,346,349],[1097,13,348,343],[1,368,350,349],[369,367,327,350],[709,373,364,344],[1089,367,349,350],[5,729,344,351],[359,729,344,351],[716,729,339,351],[1068,730,378,351]],
  [[20,12,335,346],[364,15,359,343],[726,6,353,352],[1087,6,354,352],[0,366,379,354],[379,362,342,358],[726,366,360,354],[1095,365,350,355],[8,729,346,354],[361,730,365,353],[735,725,348,358],[1095,727,349,356]]
];
const tones={"skin":[["#d89965","#a96b47","#e5ab7d","#eeb582","#855334","#e0ab7a","#e6af80","#dda374","#b87548","#a06142","#e9ac80","#e6ae7e"],["#efb582","#99613d","#e5a271","#b87448","#e4ad83","#e9ab74","#bf7d50","#d99d6e","#c88355","#efb583","#d89868","#e3a87d"]],"sleeve":[["#904027","#e4ceb4","#876046","#c48a3b","#64392e","#76543b","#9e5343","#4c4e66","#6d4735","#697147","#dac09f","#7c2927"],["#ad5033","#5f7791","#525629","#8d3b31","#4d4b31","#687647","#495369","#dac6a1","#bb602c","#5e6064","#53512f","#883c33"]]};
const tools=[
  [29,22,327,304],[423,1,302,336],[828,1,262,337],[1230,1,232,337],
  [76,342,235,331],[380,370,387,276],[781,342,356,333],[1162,343,366,332],
  [2,681,377,341],[382,681,377,338],[778,681,368,338],[1148,677,386,344]
];
export const ink='#311f19',cream='#ffeabd',gold='#ffcd6d',danger='#9e281f';
export const num=n=>String(n).padStart(2,'0');
export const pigments={hush:'#6ed3b3',ember:'#f87d36',veil:'#cf99e7'};
export const bottle={hush:2,veil:3,ember:4};
export function surface(w,h){
  const c=document.createElement('canvas');
  c.width=Math.ceil(w);c.height=Math.ceil(h);return c;
}
export function words(c,text,x,y,size,color,max,align='center',serif=false){
  c.font='bold '+Math.round(size)+'px '+(serif?'Georgia,serif':'"Segoe UI",Arial,sans-serif');
  c.fillStyle=color;c.textAlign=align;c.textBaseline='middle';
  c.fillText(String(text),x,y,max);
}
export function disc(c,x,y,rx,ry,color){
  c.fillStyle=color;c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fill();
}
export function light(c,x,y,r,color){
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00');
  c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);
}
export function tool(c,images,id,x,y,h,tilt=0){
  if(!images.tools)return;
  const [u,v,w,d]=tools[id];
  const a=h*w/d;
  c.save();c.translate(x,y);if(tilt)c.rotate(tilt);
  c.drawImage(images.tools,u,v,w,d,-a*.5,-h,a,h);c.restore();
}
export function uniform(n,seed=0){
  const id=((n-1)*7+seed*5)%24,group=+(id>=12),index=id%12;
  return {group,index,skin:tones.skin[group][index],sleeve:tones.sleeve[group][index],
    pin:Math.floor((n-1)/24),height:1-((n*19+seed*3)%9)*.011};
}

function limb(c,x,y,xx,yy,w,color){
  c.lineCap='round';c.beginPath();c.moveTo(x,y);c.lineTo(xx,yy);
  c.lineWidth=w+2.3;c.strokeStyle=ink;c.stroke();
  c.lineWidth=w;c.strokeStyle=color;c.stroke();
  c.lineWidth=w*.22;c.strokeStyle='#fff1cc55';c.stroke();
  if(w>5){
    const dir=Math.atan2(yy-y,xx-x);
    c.save();c.translate(x,y);c.rotate(dir);c.strokeStyle='#37160e8f';c.lineWidth=.52;
    for(let j=0;j<Math.hypot(yy-y,xx-x);j+=1.6){
      c.beginPath();c.moveTo(j-1,w*.36);c.lineTo(j+1,-w*(.13+.18*Math.sin(j)));c.stroke();
    }
    c.restore();
  }
}

// Work in local coordinates with the counter edge at y=0. The hand and
// tool share a grip. The mortar stays fixed, so the pestle turns inside it.
function brew(c,images,s,t,u,face){
  const busy=s.saleQueued||s.interventionQueued;
  const phase=t*(busy?5:1.35)+s.n*1.85;
  const stir=Math.sin(phase),lift=Math.cos(phase);
  const x=19+stir*(busy?7:2),y=-25+lift*(busy?3:1);
  c.save();c.scale(face,1);
  const mode=s.interventionQueued?1:s.n%3;
  const grip=mode===2?x-10:x;
  const handY=mode===2?y-4:y;
  limb(c,34,-10,grip,handY,10,u.sleeve);
  limb(c,grip,handY,grip-5,handY+1,8,u.skin);
  if(mode===2){
    tool(c,images,3,grip-6,handY+9,26,-.45+.25*stir);
    if(busy)disc(c,grip+2,handY+5+(phase%1)*13,1.7,2.5,'#a4edcc');
  }else{
    limb(c,grip+5,handY-9,14+2*stir,-3,2.4,'#d7a250');
  }
  for(let i=0;i<3;i++)limb(c,grip-4+i*1.4,handY-2+i*2,grip-.4+i*1.2,handY-1+i*2,1.6,u.skin);
  limb(c,-36,-9,-21,-4,10,u.sleeve);
  limb(c,-21,-4,-13,-4,7,u.skin);
  if(busy){
    for(let j=0;j<4;j++){
      const a=(phase*.18+j*.25)%1;
      c.globalAlpha=(1-a)*.87;
      disc(c,14+6*Math.sin(j+a*3),-12-a*30,1.6+a,2+a,'#f4fabe');
    }
    c.globalAlpha=1;
  }
  c.restore();
}

export function brewer(c,images,p,s,u,t,face,scale){
  if(s.status==='away'||s.status==='closed')return;
  const sheet=u.group?images.apprentices:images.masters;
  if(!sheet)return;
  const [x,y,w,h]=portraits[u.group][u.index];
  const sway=t?Math.sin(t*1.36+s.n*3):0;
  const nod=t&&s.saleQueued?Math.sin(t*4.3+s.n*.64):0;
  c.save();c.translate(p.x,p.y);c.scale(scale,scale);
  c.save();
  c.scale(face*(u.group?-1:1),1);
  c.translate(1.4*sway,1.1*sway+nod);
  c.rotate(.019*sway+.018*nod);
  const length=100*u.height;
  c.drawImage(sheet,x,y,w,h,-length*w/h*.5,-length+5,length*w/h,length);
  c.restore();
  if(u.pin){
    const px=-18*face;
    disc(c,px,-33,4.4,4.4,ink);
    disc(c,px,-33,3.3,3.3,['','#b8dbc7','#e1a24b','#903a46','#779dbe'][u.pin]);
    disc(c,px-1,-34,1,1,cream);
  }
  brew(c,images,s,t,u,face);
  c.restore();
}
