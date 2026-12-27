// Harbour enamel, food and hand-painted, articulated cooks. Each drawing
// uses local coordinates so the same symbols serve both pier scales.
export const ink='#102131',cream='#fff3ce',gold='#ffcb53',mint='#78ffe1',hot='#ff8566';
export const trim=bank=>bank==='west'?'#50d9c1':'#ff9754';
export const tint=bank=>bank==='west'?'#107c7d':'#bc4126';
const cocoa='#41202a',wood='#8b4031';
export function at(c,x,y,s,draw,angle=0){
  c.save();c.translate(x,y);c.scale(s,s);if(angle)c.rotate(angle);draw();c.restore();
}
export function fill(c,color,edge,width=2){
  if(color){c.fillStyle=color;c.fill()}
  if(edge){c.strokeStyle=edge;c.lineWidth=width;c.stroke()}
}
export function rect(c,x,y,w,h,r,color,edge,lw){
  c.beginPath();c.roundRect(x,y,w,h,r);fill(c,color,edge,lw);
}
export function oval(c,x,y,rx,ry,color,edge,lw){
  c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);fill(c,color,edge,lw);
}
export function path(c,color,edge,lw,...points){
  c.beginPath();c.moveTo(points[0],points[1]);
  for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
  if(color)c.closePath();fill(c,color,edge,lw);
}
export const line=(c,color,lw,...p)=>path(c,null,color,lw,...p);
export function shade(c,y,h,...colors){
  const g=c.createLinearGradient(0,y,0,y+h);
  colors.forEach((col,i)=>g.addColorStop(i/(colors.length-1),col));return g;
}
export function light(c,x,y,r,color){
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00');
  c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
}
export function label(c,value,x,y,size,color,w,weight=900){
  if(value==null||value==='')return;
  c.fillStyle=color;c.font=weight+' '+size+'px "Segoe UI", Arial, sans-serif';
  c.textAlign='center';c.textBaseline='middle';
  c.fillText(String(value),x,y,w);
}
export function lantern(c,x,y,s){
  at(c,x,y,s,()=>{
    line(c,cocoa,3,0,-31,0,-10);
    light(c,1,0,51,'#ffb42996');
    rect(c,-7,-15,14,32,3,cocoa);
    oval(c,0,0,12,14,shade(c,-13,26,'#ff5832','#ffba35','#ff8b26'),cocoa,1.6);
    oval(c,-1,-1,8,12,'#ffe65d');
    for(const y of [-8,-3,2,7])line(c,'#dc642c99',1.3,-10,y,10,y);
    oval(c,-2,0,3.6,9,'#fffecb');
    line(c,'#ff733c',3,0,17,0,22);
  });
}
export function food(c,kind,x,y,s){
  at(c,x,y,s,()=>{
    if(kind==='egg'){
      c.beginPath();c.moveTo(-24,-5);
      c.bezierCurveTo(-24,-21,-10,-15,-3,-21);c.bezierCurveTo(13,-28,16,-14,23,-10);
      c.bezierCurveTo(34,0,23,11,17,16);c.bezierCurveTo(5,24,-7,13,-15,16);
      c.bezierCurveTo(-29,20,-32,7,-24,-5);fill(c,'#fffdf2','#c6772b',2.4);
      oval(c,2,-2,13,12,shade(c,-14,24,'#ffde42','#ff9e0a','#ef6306'),'#de6717',1.4);
      oval(c,0,-7,5,3,'#fff9bb');
    }else if(kind==='prawn'){
      path(c,'#ff6940',cocoa,2,-12,5,-29,4,-25,15,-18,13,-22,23,-7,20,-3,11);
      c.beginPath();c.moveTo(-15,-7);c.bezierCurveTo(-16,-27,19,-30,24,-8);
      c.bezierCurveTo(31,19,-6,30,-15,12);c.lineTo(-10,5);c.bezierCurveTo(0,9,13,0,4,-7);
      c.lineTo(-15,-4);fill(c,'#ff7844',cocoa,2.5);
      line(c,'#ffdf9d',4,10,-5,19,-11);
      line(c,'#ffdf9d',4,9,3,20,8);
      line(c,'#ffdf9d',4,2,8,6,16);
      oval(c,-6,-13,3,3,ink);
      line(c,'#ffbd93',2,-13,-14,-21,-19,-27,-14);
    }else if(kind==='rice'||kind==='noodles'){
      const rice=kind==='rice';
      if(rice){
        oval(c,0,-4,22,14,cream);
        for(let i=-2;i<=2;i++)oval(c,i*8,-14+i*i*2.2,7.4,7,'#fffefa');
        for(let i=0;i<6;i++)line(c,'#efd5ae',2,-13+i*5,-8-i%3*3,-10+i*5,-6-i%3*3);
      }else{
        for(const i of [0,6])line(c,cream,3.7,-25,-24+i,15,-12+i);
        for(let i=-2;i<3;i++){
          c.beginPath();c.moveTo(i*5,-14+i*1.5);c.bezierCurveTo(i*5+6,-9,i*5-3,-4,i*5,5);
          fill(c,null,gold,3.7);
        }
      }
      rect(c,-10,14,20,7,2,rice?'#5ac9dd':'#ff6d39',ink,1.5);
      c.beginPath();c.moveTo(-25,-1);c.bezierCurveTo(-23,24,21,25,25,-1);c.closePath();
      fill(c,rice?'#54cee7':'#fb5933',ink,2);
      line(c,cream,3,-23,1,23,1);
      if(rice)line(c,'#176584',3,-12,7,-6,10,0,7,6,10,12,7);
      else for(const i of [-1,0,1])oval(c,i*8,9,2.5,2.4,cream);
    }
  });
}
export function wok(c,x,y,s,active,urgent){
  at(c,x,y,s,()=>{
    line(c,ink,12,24,-2,49,-19);line(c,wood,7,30,-7,49,-19);
    line(c,'#ffbd6d',2.5,31,-10,47,-21);
    oval(c,0,9,39,26,ink);
    if(active){
      light(c,0,8,53,urgent?'#ff5b15':'#ffb31c');
      oval(c,0,9,38,24,urgent?'#ff501b':'#ffc04e');
    }
    oval(c,0,2,39,28,'#1b2b39','#132339',2);
    oval(c,0,-2,37,27,shade(c,-28,51,'#102030','#405260'),active?'#eef3ee':'#8ba2ae',3);
    if(!active)line(c,'#89a3ab',2,-27,6,-20,12,-13,14);
  });
}
export function chef(c,x,y,s,n,bank,t,action,reach=0){
  const face=['#ffc38c','#f3ae70','#b86440','#f4ae79','#da8658','#8f4c34'][n%6];
  const hair=['#612726','#4f2124','#211928','#75362a','#251f2b'][n%5],cloth=trim(bank);
  const phase=t/480+n*3.5,breathe=Math.sin(phase),beat=action?Math.sin(phase*5):breathe*.3;
  const dark='#35212a';
  at(c,x,y,s,()=>{
    oval(c,0,44,38,7,'#25142073');
    for(const j of [-1,1])oval(c,j*12,40,10,6,dark);
    rect(c,-24,12,48,29,10,cloth,dark,2.5);
    rect(c,-15,14,30,26,5,'#fff5d6',dark,1.6);
    rect(c,-9,27,18,9,3,tint(bank));
    for(const j of [-1,1]){
      const endX=j*32+Math.max(0,j)*reach*9,endY=29+j*beat*6-reach*20;
      line(c,dark,16,j*19,19,endX,endY);
      line(c,cream,12,j*19,19,endX,endY);
      oval(c,endX,endY,8,8,face,dark,1.8);
      if(j===1&&action){
        line(c,dark,4,endX-3,endY+5,endX+11,endY-16);
        oval(c,endX+11,endY-16,6,7,'#afc8cc',dark,2);
      }
    }
    at(c,reach*4,breathe*1.2-2*reach,1,()=>{
      oval(c,0,2,30,24,hair,dark,2.5);
      for(const j of [-1,1])oval(c,j*26,5,5,7,face,dark,1.7);
      oval(c,0,4,25,19,face,dark,1.7);
      oval(c,-10,-10,13,6,hair);oval(c,17,-9,8,7,hair);
      if(n%3===0)for(const j of [-1,1])oval(c,j*25,-4,6,8,hair);
      for(const j of [-1,1]){
        const eye=j*10+3;
        if(t&&((t+n*901)%4129)<150)line(c,dark,2.4,eye-3,4,eye+3,4);
        else{
          oval(c,eye,4,3,4.6,dark);oval(c,eye-.8,2.2,1.1,1.2,'#fffdde');
        }
        oval(c,16*j+2,10,4.6,2.8,'#fe765688');
      }
      if(n%5===3){
        oval(c,-3,12,7,4,hair);oval(c,8,12,7,4,hair);
      }else{
        c.beginPath();c.arc(3,10,4.5,.13,Math.PI-.13);fill(c,null,dark,2.35);
      }
      if(n%4===2){
        for(const j of [-1,1])oval(c,j*10+3,4,8,8,null,dark,1.7);
        line(c,dark,1.6,0,3,6,3);
      }
      // A piped toque, with one continuous silhouette.
      c.beginPath();c.moveTo(-23,-13);c.lineTo(-24,-22);
      c.bezierCurveTo(-45,-30,-29,-49,-15,-43);c.bezierCurveTo(-9,-60,14,-55,15,-42);
      c.bezierCurveTo(34,-48,42,-27,25,-22);c.lineTo(24,-13);c.closePath();
      fill(c,shade(c,-51,38,'#ffffff','#fff7db','#d8d5c4'),dark,2.7);
      for(const j of [-1,1])line(c,'#ded5c5',2.5,j*14,-35,j*13,-27);
      rect(c,-25,-20,50,8,3,cloth,dark,1.6);
      oval(c,16,-16,3,3,gold);
    },beat*.065+reach*.08);
  });
}
