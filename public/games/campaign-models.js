// Local coordinates use the same basis as the rest of the 3D stage.
// Combatants have a small footprint and oversized weapons for on-air clarity.
const bronze='#bd7937',gold='#f7b849',light='#fff3c4',night='#1b2037',leather='#733e30',mail='#66759a';
const around=(n,f)=>{for(let i=0;i<n;i++){const t=Math.PI*2*i/n;f(Math.cos(t),Math.sin(t),i);}};
const sides=[-1,1];
export function warModel({box:B,cyl:C,ball:S,rod:R,gem:G,glow:L},type,c,n){
 const fire='#ff6a24',ice='#83fdfe';
 const base=(r,z=0)=>{
   C(0,0,z,r,4,night,10,r*.93);
   C(0,0,z+4,r*.95,3,bronze,10,r*.88);
   C(0,0,z+7,r*.89,3,mail,10,r*.86);
 };
 if(type==='spire'||type==='heart'){
   const big=type==='heart',r=big?36:22;
   base(r);C(0,0,10,r*.8,4,gold,10,r*.72);C(0,0,14,r*.71,3,night,10);
   C(0,0,17,r*.59,16,bronze,8,r*.29);
   C(0,0,32,r*.32,6,night,8,r*.39);
   C(0,0,37,r*.41,3,gold,8,r*.42);
   around(big?8:5,(u,v,i)=>{
     const a=r*u,b=r*v,ht=i%2&&big?38:19;
     G(a*.74,b*.74,19,7,7,12,mail);
     R(a*.94,b*.94,8,a*.54,b*.54,26,4,bronze);
     R(a*.54,b*.54,26,a*.74,b*.74,38,3,gold);
     R(a*.74,b*.74,38,a*.68,b*.68,38+ht-7,2,bronze);
     G(a*.68,b*.68,36+ht,4,4,9,c);
     G(a*.48,b*.48,32,3,3,6,c);
   });
   const h=big?68:54;
   G(0,0,h,r*.49,r*.49,big?32:21,c);
   G(0,4,h,r*.29,r*.29,big?24:14,light);L(0,0,h,r*2,c);
   S(0,0,h+(big?35:25),2.7,light);return;
 }
 if(type==='machine'){
   base(47);C(0,0,10,42,27,mail,12,36);
   C(0,0,33,42,9,bronze,12,43);
   C(0,0,42,40,19,night,12,34);
   around(12,(u,v,i)=>{
     R(u*38,v*38,12,u*40,v*40,47,3,i%2?gold:leather);
     G(u*35,v*35,61,6,6,17,i%2?mail:c);
   });
   G(0,0,69,39,39,39,mail);G(0,12,74,32,28,33,bronze);
   S(0,23,79,29,night);
   S(0,36,81,22,c);S(0,49,87,11,night,1.6);L(0,47,87,45,c);
   for(const d of sides){
     R(d*22,36,100,0,45,94,5,gold);
     R(d*14,-11,86,d*39,-18,105,9,bronze);
     R(d*39,-18,105,d*36,-26,124,5,gold);
     G(d*36,-26,125,4,4,14,c);
     R(d*29,0,66,d*66,12,70,14,mail);
     G(d*48,6,73,22,22,26,night);
     G(d*48,6,80,17,17,21,bronze);
     S(d*65,11,69,15,night);
     R(d*67,12,65,d*78,42,37,11,bronze);
     G(d*78,45,30,22,19,20,mail);
     for(let j=-1;j<=1;j++)R(d*78+9*j,48,33,d*78+10*j,64,13,4,night);
   }
   return;
 }
 if(type==='hydra'){
   S(0,0,19,43,'#245064',.83);
   for(let j=0;j<5;j++){
     const x=16*(j-2);
     for(let i=0;i<4;i++){
       const y=30-i*10;
       const z=23+9*i-3*Math.abs(j-2);
       G(x,y,z,13,15,13,'#244756');
       G(x,y+4,z+3,11,13,11,j%2?'#388283':'#42747b');
     }
   }
   R(-23,33,34,0,42,19,3,bronze);R(23,33,34,0,42,19,3,bronze);
   G(0,43,25,7,7,10,c);L(0,42,25,17,c);
   for(const d of sides){
     R(26*d,0,17,58*d,23,11,11,'#277685');
     for(let j=0;j<3;j++)R(58*d+j*5,23,11,63*d+j*6,44,3,3,light);
     R(26*d,-3,26,63*d,-34,75,5,mail);R(63*d,-34,75,97*d,-22,83,3,bronze);
     G(95*d,-22,82,7,5,12,gold);
     for(let j=0;j<10;j++){
       const x=34+j*6;
       const ht=66-Math.abs(5-j)*3;
       R(x*d,-21,ht,d*x*1.13,-6,22+Math.sin(j)*6,4,j%4?'#287788':'#134960');
       G(x*d,-23,ht,6,7,9,'#19708e');
     }
   }
   for(let neck=-1;neck<=1;neck++){
     const apex=neck?74:109;
     for(let j=0;j<8;j++){
       const x=neck*(19+5*j),y=-Math.sin(j*.48)*19+(neck?0:14),z=22+(apex-22)*j/7;
       S(x,y,z,15-j*.52,'#27647a');
       S(x,y+7,z+1,9-j*.24,'#9bb085');
       G(x,y-7,z+6,6,8,13,bronze);
     }
     const x=54*neck,y=neck?6:20,z=apex;
     S(x,y,z,16,'#21576b');G(x,y-4,z+8,18,18,16,'#22818b');
     for(const d of sides){
       R(x+11*d,y-2,z+7,x+20*d,y-13,z+20,3.3,bronze);
       G(x+20*d,y-13,z+24,4.7,5,12,light);
       S(x+10*d,y+13,z+8,5,night);
       S(x+10*d,y+16,z+10,3.5,'#ffe873');L(x+10*d,y+16,z+10,13,'#ffce12');
       R(x+13*d,y+8,z+16,x+4*d,y+13,z+13,2.4,bronze);
       G(x+8*d,y+31,z-6,2.5,3,7,light);
       G(x+12*d,y+17,z,6,7,8,'#389189');
       G(x+14*d,y+11,z+6,6,6,7,'#356e75');
     }
     S(x,y+20,z-10,11,'#2b1424',.55);
     S(x,y+21,z-8,10,'#aa3f4f',.38);
     S(x,y+22,z,11,'#319395',.60);
     for(const d of sides)S(x+d*4,y+28,z+4,1.6,night);
     G(x,y,z+19,6,5,9,c);
   }
   return;
 }
 if(type==='bat'||type==='rat'||type==='ogre'){
   const wing=type==='bat',brute=type==='ogre',r=brute?11:7;
   G(0,0,8,r+3,r+2,r+5,night);S(0,6,13,r,brute?'#68353b':'#423357');
   for(const d of sides){
     const u=d*r;
     G(u*.9,3,20,3,3,8,brute?light:mail);S(u*.47,12,16,2,c);
     if(wing){
       R(u,1,15,u*2.4,-3,20,2.5,night);
       R(u*2.4,-3,20,u*3,6,12,2,mail);
       G(u*1.6,4,13,9,9,5,'#784875');
     }else if(brute){
       R(u,1,19,u*1.5,5,9,5,leather);G(u,1,22,7,6,8,mail);
     }
   }
   if(type==='rat')R(0,-6,10,6,-17,7,1.5,bronze);
   L(0,8,15,12,c);return;
 }
 // Heavy front lines, mobile cavalry, archers and casters share a rig.
 const rider=type==='lancer',mage=type==='sage'||type==='spark',archer=type==='hawk';
 const z=rider?14:0;
 if(rider){
   S(0,0,14,11,leather,.75);
   for(const d of sides)for(const q of sides)R(d*5,q*6,11,d*6,q*8,1,2,night);
   R(0,6,13,0,13,22,5,leather);G(0,15,22,5,7,6,leather);
   R(0,-7,14,1,-18,10,2,night);B(0,13,24,9,5,3,c);
 }
 for(const d of sides){
   B(d*4,0,z+1,6,8,5,night);R(d*4,0,z+4,d*3,0,z+10,2.6,leather);
   S(d*7,0,z+16,4.6,mage?c:mail);
   R(d*7,0,z+15,d*9,5,z+11,2.4,bronze);
 }
 C(0,0,z+5,mage?10:8,12,c,8,6);
 C(0,0,z+10,8,2,gold,8);
 G(0,-5,z+10,9,6,10,c);
 S(0,0,z+22,8,night);
 C(0,0,z+23,9,6,c,8,6);
 C(0,0,z+29,6,3,mage?bronze:c,8,2);
 C(0,0,z+23,9,2,gold,8);
 for(const d of sides)B(2.8*d,7.8,z+20.5,2.5,2,2,light);
 if(mage){
   C(0,0,z+26,9,12,c,7,1);
   R(10,6,z+2,10,6,z+27,1.6,bronze);
   G(10,6,z+28,4,4,7,type==='spark'?fire:ice);
   L(10,6,z+28,16,c);
 }else if(archer){
   R(5,7,z+5,12,8,z+15,1.5,gold);
   R(12,8,z+15,5,7,z+28,1.5,gold);
   R(5,7,z+5,5,7,z+28,.55,light);
   R(-5,-3,z+27,-12,-7,z+33,2.3,c);
 }else{
   const lance=rider||type==='pike';
   S(-8,7,z+13,7,bronze,1.13);G(-8,11,z+13,6,4,7,c);
   R(9,5,z+3,9,7,z+(lance?38:16),1.4,leather);
   G(9,7,z+(lance?39:24),lance?2:3,2,lance?6:11,light);
   R(0,0,z+29,0,-7,z+33,2.7,c);
   R(0,-7,z+33,0,-12,z+29,2.2,c);
 }
}
