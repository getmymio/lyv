export const ink='#211841',shade='#473278',cream='#fff3d6',paper='#fffdf8',
  violet='#8050e9',mint='#25e3c3',aqua='#54edff',pink='#ff4a91',
  gold='#ffe460',brass='#ffa632',skin='#ffc792',coral='#ed7c68',danger='#ee2746';
export const costume={hook:mint,rubber:'#ff689c',fuse:'#ff934a',spring:'#af98ff'};
export const tau=2*Math.PI;
// Static silhouettes have reusable paths. Dynamic limbs and trails pass
// Path2D objects directly, so animation never expands the cache.
const silhouettes=new Map();
export function tools(c){
  function style(shape,fill,width,stroke){
    if(fill){c.fillStyle=fill;c.fill(shape);}
    if(width){c.strokeStyle=stroke;c.lineWidth=width;c.stroke(shape);}
  }
  function path(d,fill=null,width=0,stroke=ink){
    let shape=d;
    if(typeof d==='string'){
      if(!silhouettes.has(d))silhouettes.set(d,new Path2D(d));
      shape=silhouettes.get(d);
    }
    style(shape,fill,width,stroke);
  }
  function rect(x,y,w,h,fill,width=0,r=0,stroke=ink){
    if(!r&&!width){c.fillStyle=fill;c.fillRect(x,y,w,h);return;}
    const shape=new Path2D();
    shape.roundRect(x,y,w,h,r);
    style(shape,fill,width,stroke);
  }
  function oval(x,y,rx,ry,fill,width=0,stroke=ink){
    const shape=new Path2D();
    shape.ellipse(x,y,rx,ry,0,0,tau);style(shape,fill,width,stroke);
  }
  const dot=(x,y,r,f,w=0,s=ink)=>oval(x,y,r,r,f,w,s);
  function line(x,y,X,Y,color,width){
    c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);
    c.lineWidth=width;c.strokeStyle=color;c.stroke();
  }
  function curve(x,y,u,v,X,Y,color,width,outline=0){
    c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(u,v,X,Y);
    if(outline){c.lineWidth=width+2*outline;c.strokeStyle=ink;c.stroke();}
    c.lineWidth=width;c.strokeStyle=color;c.stroke();
  }
  function begin(x,y,xScale=1,yScale=xScale,angle=0){
    c.save();c.translate(x,y);if(angle)c.rotate(angle);c.scale(xScale,yScale);
  }
  const end=()=>c.restore();
  function text(msg,x,y,size,color=ink,max=2000,align='center',angle=false,stroke=0,border=ink){
    c.textAlign=align;c.textBaseline='middle';
    c.font=(angle?'italic ':'')+'900 '+size+'px "Arial Black", Arial, sans-serif';
    if(stroke){c.strokeStyle=border;c.lineWidth=stroke;c.strokeText(msg,x,y,max);}
    c.fillStyle=color;c.fillText(msg,x,y,max);
  }
  function blend(y1,y2,...colors){
    const g=c.createLinearGradient(0,y1,0,y2);
    colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));
    return g;
  }
  function star(x,y,r,f,angle=0,n=5,stroke=0){
    const shape=new Path2D();
    for(let i=0;i<2*n;i++){
      const a=angle+i*Math.PI/n,k=r*(i%2?.45:1);
      shape.lineTo(x+k*Math.sin(a),y-k*Math.cos(a));
    }
    shape.closePath();style(shape,f,stroke,ink);
  }
  function flare(x,y,r,angle=0,fill=paper){
    begin(x,y,r/20,r/20,angle);
    path('M0 -20Q1 -2 16 0Q2 2 0 20Q-2 1 -16 0Q-1 -2 0 -20Z',fill);
    end();
  }
  return {c,begin,end,rect,oval,dot,path,line,curve,text,blend,star,flare};
}
