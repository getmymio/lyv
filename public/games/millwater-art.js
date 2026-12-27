// Shared drawing primitives for the live street layer and status text.
export function paintKit(c){
  c.lineJoin=c.lineCap="round";
  const range=(n,f)=>{for(let i=0;i<n;i++)f(i)};
  function path(points){
    c.beginPath();
    for(let i=0;i<points.length;i+=2) c.lineTo(points[i],points[i+1]);
  }
  function poly(color,...pts){path(pts);c.fillStyle=color;c.closePath();c.fill()}
  function line(color,w,...pts){path(pts);c.strokeStyle=color;c.lineWidth=w;c.stroke()}
  function box(color,x,y,w,h,r=0){
    c.fillStyle=color;
    if(r){c.beginPath();c.roundRect(x,y,w,h,r);c.fill()}
    else c.fillRect(x,y,w,h);
  }
  function oval(color,x,y,w,h=w){
    c.fillStyle=color;c.beginPath();c.ellipse(x,y,w,h,0,0,Math.PI*2);c.fill();
  }
  function shade(y,y2,...stops){
    const grad=c.createLinearGradient(0,y,0,y2);
    stops.forEach((s,i)=>grad.addColorStop(i/(stops.length-1),s));return grad;
  }
  function text(s,x,y,size,color='#fff5d1',weight=700,font='Arial',max=2000){
    c.fillStyle=color;c.textAlign='center';c.textBaseline='middle';c.font=weight+' '+size+'px '+font;
    c.fillText(s,x,y,max);
  }
  function local(x,y,s,fn){c.save();c.translate(x,y);c.scale(s,s);fn();c.restore()}
  function glow(x,y,size,color){
    const g=c.createRadialGradient(x,y,0,x,y,size);g.addColorStop(0,color);g.addColorStop(1,'#ffbd3600');oval(g,x,y,size);
  }
  function barge(x,y,s,tall){
    local(x,y,s,()=>{
      if(tall)c.rotate(Math.PI/2);
      oval('#133e47a1',-3,4,31,8);
      for(const sign of [-1,1]){
        line('#b9dacc99',1.4,-52,12*sign,-18,8*sign,18,8*sign,27,2*sign);
        line('#b9dacc66',.9,-72,17*sign,-46,15*sign);
      }
      poly('#172d33',-26,-8,19,-8,29,0,19,8,-26,8);
      poly('#eccb8e',-25,-7,19,-7,27,0,19,7,-25,7);
      box('#835330',-19,-6,38,12);
      for(let i=0;i<5;i++){
        box('#ac7943',-15+i*6,-5,5,10);
        line('#d6a85c',1,-14+i*6,-5,-14+i*6,4);
      }
      box('#913a28',-27,-9,12,15,1);
      box('#e7c78f',-25,-8,10,12,1);
      oval('#403738',-20,-1,3);
      glow(23,-2,9,'#ffcc6899');
    });
  }
  function lamp(x,y,s){
    local(x,y,s,()=>{
      oval('#534831a8',0,0,4,2);
      box('#243e43',-1,-15,2,15);
      poly('#32423f',-5,-19,0,-23,5,-19,2,-13,-2,-13);
      glow(0,-16,16,'#ffbd4088');
      box('#ffe386',-2.25,-18,4.5,4.5);
    });
  }
  function tram(x,y,s,tall){
    local(x,y,s,()=>{
      if(tall)c.rotate(Math.PI/2);
      oval('#12291e72',0,5,25,8);
      box('#612d2a',-21,-7,42,16,4);box('#c5372a',-21,-6,42,12,3);
      box('#ffcc6d',-21,2,42,2);range(6,i=>box('#ffe698',-19+i*6.5,-4,5,5,1));
      box('#3d5057',-23,-12,46,8,3);box('#d4cbab',-20,-11,40,4,1);
      line('#2c3d40',1.5,-7,-11,0,-18,7,-11);
      glow(22,0,12,'#ffff98cc');oval('#fff9b3',21,0,2);
    });
  }
  function wheel(x,y,r,metal=false,angle=0){
    local(x,y,r/15,()=>{
      oval('#41332c',0,0,16);
      oval(metal?'#335065':'#a0552d',0,0,14);
      oval('#3f3731',0,0,11.5);
      c.rotate(angle);
      range(10,()=>{
        c.rotate(Math.PI/5);
        box(metal?'#82a5ab':'#d28c40',-1.1,0,2.3,13);
        box(metal?'#c0dbd0':'#e7ad6a',-2.8,13,5.5,2);
      });
      oval('#563528',0,0,4);oval('#ffe097',0,0,2.3);
    });
  }
  function bolt(x,y,s){local(x,y,s,()=>poly('#fff3a9',1,-9,-6,1,0,1,-2,9,7,-2,2,-2))}
  function loaf(x,y,s){
    local(x,y,s,()=>{
      oval('#ffe493',0,0,9,5);
      for(let x=-4;x<=4;x+=4)line('#784637',1.2,x,-4,x-1,0);
    });
  }
  return {c,box,poly,line,shade,oval,text,local,glow,lamp,tram,barge,bolt,loaf,wheel};
}
