// Paint the four playable jungle paths into the terrain's diffuse map once
// per orientation. The banks share a seed and coordinates with the nav paths.
export function coverTrails(ground,plan){
 const canvas=document.createElement('canvas');
 canvas.width=ground.canvas.width;canvas.height=ground.canvas.height;
 const ctx=canvas.getContext('2d');
 ctx.setTransform(ground.getTransform());
 const s=plan.portrait?4/3:1;
 let seed=4813;
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const arc=(x,y,r,d,color)=>{
   ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(x,y,r,d,0,0,Math.PI*2);ctx.fill();
 };
 const stone=(x,y,r,angle)=>{
   ctx.save();ctx.translate(x,y);ctx.rotate(angle);
   const sand=['#a78b67','#917457','#a38b62','#877456','#9c8a61'][Math.floor(random()*5)];
   const points=Array.from({length:7},(_,j)=>{
     const a=j*2*Math.PI/7,f=.77+random()*.4;
     return [Math.cos(a)*r*f,Math.sin(a)*r*.59*f];
   });
   for(const [shift,col] of [[2.2,'#1c261f9c'],[1,'#453a29'],[-.7,'#c7af83'],[0,sand]]){
     ctx.beginPath();for(const [u,v] of points)ctx.lineTo(u,v+shift);
     ctx.closePath();ctx.fillStyle=col;ctx.fill();
   }
   ctx.restore();
 };
 function fern(x,y,r){
   arc(x+3,y+3,r,r*.68,'#081c1bb5');
   for(let j=0;j<15;j++){
     const t=j*2.4,len=r*(1-j/27)*(.72+.48*random());
     const dx=Math.cos(t)*len,dy=Math.sin(t)*len*.71;
     ctx.fillStyle=['#112e23','#1b4d2b','#315c2a','#486f2a','#799342'][Math.floor(j/3)];
     ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+dx*.43-dy*.22,y+dy*.41+dx*.18-2);
     ctx.lineTo(x+dx,y+dy-4);ctx.lineTo(x+dx*.54+dy*.21,y+dy*.51-dx*.18-1);ctx.fill();
   }
 }
 ctx.save();ctx.scale(s,s);ctx.lineJoin='round';ctx.lineCap='round';
 for(const {path} of plan.encounter.trails){
   const nodes=path.map(([x,y])=>[x/s,y/s]);
   ctx.beginPath();for(const q of nodes)ctx.lineTo(...q);
   for(const [b,c] of [[40,'#172b2024'],[26,'#20352082'],[19,'#384423aa'],[14,'#785f3eaa'],[10,'#876e45']]){
     ctx.lineWidth=b;ctx.strokeStyle=c;ctx.stroke();
   }
   for(let j=1;j<nodes.length;j++){
     const [x,y]=nodes[j-1],[u,v]=nodes[j],a=Math.atan2(v-y,u-x),d=Math.hypot(u-x,v-y);
     for(let k=0;k<d;k+=.7){
       const f=k/d,offset=(random()-.5)*38;
       arc(x+(u-x)*f-Math.sin(a)*offset,y+(v-y)*f+Math.cos(a)*offset,random()*1.8,.9,random()<.4?'#ffefbb40':'#1122194a');
     }
     const n=Math.ceil(d/8);
     for(let k=0;k<n;k++){
       const f=(k+.5)/n,px=x+(u-x)*f,py=y+(v-y)*f;
       stone(px+random()*2-1,py+random()*2-1,4+random()*2.5,a+Math.PI*.5+random()*.55);
       if((j===1&&k<3)||(j===nodes.length-1&&n-k<=3))continue;
       for(const side of [-1,1]){
         const offset=(13+random()*9)*side;
         const tx=px-Math.sin(a)*offset,ty=py+Math.cos(a)*offset;
         if(random()<.8)fern(tx,ty,5+random()*9);
         if(random()<.3)arc(tx-3,ty-4,1.4,1.4,random()<.4?'#fee986':'#b8acfc');
       }
     }
   }
 }
 ctx.globalCompositeOperation='destination-out';
 // Dissolve into the edges of the actual stone causeways and keep their
 // broad central strips unobstructed, even at the double trail on Mid.
 for(const {path} of plan.encounter.lanes){
   ctx.beginPath();
   for(const [x,y] of path)ctx.lineTo(x/s,y/s);
   for(let i=0;i<12;i++){
     ctx.lineWidth=98-5*i;
     ctx.strokeStyle='rgba(0,0,0,'+(.08+.028*i)+')';ctx.stroke();
   }
 }
 ctx.restore();
 ground.save();ground.resetTransform();ground.globalAlpha=.85;
 ground.drawImage(canvas,0,0);ground.restore();
}
