// Reusable model parts. Units are local to each object. X is across the
// screen, Y points toward the viewer, and Z is height above the ground.
const dark='#233043',wood='#9b5534',ivory='#fff1ba',brass='#f7b849',slate='#617387',frost='#a7dced';
export function sculpt({box:B,cyl:C,ball:S,rod:R,gem:G,glow:L},type,tint,seed=1){
 const repeat=(n,f)=>{for(let i=0;i<n;i++)f(i)};
 const rim=(n,r,f)=>repeat(n,i=>f(Math.cos(i*6.283/n)*r,Math.sin(i*6.283/n)*r,i));
 const plank=(x,y,z,w,d,h,c)=>B(x,y,z,w,d,h,c);
 const post=(x,y,z,h,c=wood,r=1.8)=>C(x,y,z,r,h,c,8);
 const roof=(z,r,h,c=tint)=>{C(0,0,z,r,h,c,8,1);C(0,0,z-1,r+1,2,brass,8);S(0,0,z+h,1.9,ivory)};
 const pane=(x,y,z,w=4,h=7)=>{B(x,y,z,w+2,2,h+2,wood);B(x,y+1,z+1,w,2,h,ivory)};
 switch(type){
 case 'pine':{
   post(0,0,0,35,wood,3);
   repeat(4,j=>{
     const r=19-j*3;
     C(0,0,9+j*12,r,25,tint,9,1);
     if(seed%3===1)C(0,0,14+j*12,r*.84,21,'#d9f0fc',9,1);
   });break;
 }
 case 'palm':case 'tree':{
   const palm=type==='palm';
   R(0,0,0,3,0,34,3.5,wood);
   rim(palm?9:6,13,(x,y,j)=>{
     const z=29+4*Math.sin(j*2);
     R(1,0,19,x,y,z,2.4,wood);
     if(palm){R(2,0,37,x*1.8,y*1.8,z,4.6,j%2?'#61a83a':tint);S(x*.24,y*.24,32,3,wood);}
     else{
       S(x,y,z,12,j%2?tint:'#3b8545',.95);
       S(x-3,y-2,z+6,8,j%2?'#83b347':tint);
       if(j%2)S(x*1.51,y*1.51,z+5,2.6,'#ff9250');
     }
   });
   if(!palm)S(0,0,43,15,tint);break;
 }
 case 'rock':G(0,0,6,16,14,11,tint);G(-9,6,3,9,10,6,slate);G(12,4,3,7,7,8,dark);break;
 case 'wall':case 'tower':{
   const big=type==='tower',ht=big?38:17;
   C(0,0,0,22,6,dark,8,19);C(0,0,5,18,ht,slate,8,14);
   for(const z of [5,ht*.57,ht+2])C(0,0,z,19-z*.063,3,dark,8);
   rim(8,15,(x,y,j)=>{B(x,y,ht+5,6,6,7,j%2?slate:ivory);if(big)B(x,y,13,3,3,15,tint);});
   C(0,0,ht+3,18,3,brass,8);
   if(big){G(0,0,55,9,9,18,tint);L(0,0,56,34,tint);}
   break;
 }
 case 'tent':case 'house':case 'mill':case 'market':{
   const mill=type==='mill',stall=type==='market',tent=type==='tent';
   const ht=mill?42:stall?21:24;
   B(0,0,0,43,34,4,dark);
   if(!stall)B(0,0,4,38,31,ht-4,tent?tint:'#ebcf9d');
   for(const x of [-18,18])for(const y of [-14,14])post(x,y,3,ht);
   if(!stall){
     B(0,16,4,10,2,15,wood);B(2,18,9,1.5,1,2,brass);
     for(const x of [-12,12])pane(x,15,10);
     for(const x of [-20,20])B(x,0,10,1.5,8,7,ivory);
     B(0,0,ht-2,41,34,3,wood);
     if(!mill&&!tent){B(10,-7,ht,6,8,19,slate);B(10,-7,ht+18,8,10,3,ivory);}
   }else{
     B(0,13,3,40,9,8,wood);
     repeat(7,i=>S(-16+5*i,14,13,3,[brass,'#b9e56c','#df5033'][i%3]));
   }
   repeat(6,j=>{for(const side of [-1,1]){
     B(0,side*(17-j*3),ht+j*2.6,46,6,4,j%2===0&&stall?ivory:tint);
     B(0,side*(19-j*3),ht+j*2.6,46,1,1,stall?ivory:'#753d34');
   }});
   B(0,0,ht+16,48,4,3,brass);
   if(mill){
     S(0,23,36,5,brass);
     for(let i=0;i<4;i++){
       const x=Math.cos(i*1.57+.45),z=Math.sin(i*1.57+.45);
       R(0,23,36,x*29,23,36+z*29,1.8,wood);
       R(x*11,23,36+z*11,x*27,23,36+z*27,3.5,ivory);
     }
   }break;
 }
 case 'crystal':
   C(0,0,0,15,4,dark,6,13);C(0,0,3,12,3,brass,6);
   G(0,0,25,10,11,21,tint);G(9,1,16,6,6,15,frost);G(-7,4,14,7,6,11,tint);L(0,0,26,33,tint);break;
 case 'flag':case 'torch':
   C(0,0,0,8,6,dark,8,5);post(0,0,5,42,wood);S(0,0,47,3,brass);
   if(type==='flag'){repeat(6,i=>B(3+4*i,Math.sin(i)*2,29+i*.65,4.3,2,16-i*1.1,tint));B(7,1,35,6,4,5,ivory);}
   else {C(0,0,32,4,9,slate,6,9);C(0,0,39,9,3,brass,8);G(0,0,49,7,7,13,tint);G(-1,2,46,4,6,8,ivory);L(0,0,50,55,tint);}
   break;
 case 'barrel':C(0,0,0,11,24,wood);for(const z of [2,19])C(0,0,z,12,3,dark);C(0,0,24,10,1,tint);break;
 case 'chest':case 'crate':
   B(0,0,0,30,22,18,wood);B(0,0,17,32,23,5,tint);
   for(const x of [-10,10]){B(x,0,0,3,24,23,brass);B(x,13,12,2,1,2,dark);}
   B(0,12,10,7,2,10,brass);B(0,14,13,2,2,5,dark);break;
 case 'crop':
   B(0,0,0,40,34,4,wood);B(0,0,4,36,30,2,'#573825');
   repeat(6,i=>{const x=i%3*11-11,y=i<3?-7:7;
     post(x,y,6,11,'#4b8828',1.4);S(x-3,y,12,4,'#88b939',.6);S(x+3,y,15,4,'#449345',.6);G(x,y,18,3.5,4,6,tint);});break;
 case 'cannon':
   C(0,0,0,16,5,slate);B(0,0,4,19,20,9,wood);
   for(const x of [-12,12]){R(x-2,0,10,x+2,0,10,10,dark);S(x,0,10,4,brass);}
   R(0,-7,13,0,20,22,7,tint);R(0,17,21,0,23,23,8,brass);R(0,22,23,0,25,24,5,dark);break;
 case 'forge':case 'well':case 'fountain':{
   C(0,0,0,21,7,slate);C(0,0,7,18,3,tint);
   rim(12,19,(x,y,i)=>C(x,y,6,5,5,i%2?slate:ivory,6));
   if(type==='well'){for(const x of [-15,15])post(x,0,8,24);B(0,0,32,38,4,3,wood);R(0,0,12,0,0,31,1,ivory);}
   else if(type==='fountain'){post(0,0,8,17,ivory,4);C(0,0,23,9,4,ivory,12,14);S(0,0,30,6,tint);}
   else{B(0,-10,8,17,11,20,dark);rim(5,9,(x,y)=>G(x,y,15,5,5,11,brass));}
   L(0,0,16,37,tint);break;
 }
 case 'bridge':
   repeat(13,i=>plank(0,i*5-30,1,39,4.7,5,i%2?wood:tint));
   for(const x of [-18,18]){repeat(4,i=>post(x,i*20-30,1,15));B(x,0,16,3,64,3,ivory);}break;
 case 'ship':
   B(0,0,3,24,53,7,wood);B(0,0,9,20,50,3,ivory);G(0,-27,8,12,14,7,wood);
   for(const x of [-12,12])B(x,0,9,3,54,6,tint);
   post(0,0,8,42,wood);R(-16,0,42,16,0,42,1,wood);
   repeat(7,i=>B(0,-4*Math.sin(i*.5),18+i*3.4,27-i*.65,2,4,i%3?tint:ivory));
   B(5,0,47,11,2,6,tint);B(0,18,12,15,9,6,wood);break;
 case 'dragon':
   S(0,0,25,21,tint,1.25);S(0,15,42,17,tint);S(0,28,36,11,dark,.74);
   repeat(5,i=>S(0,-18-8*i,19-i*2,10-i*1.5,tint));
   for(const side of [-1,1]){
     R(side*8,10,45,side*18,3,64,4,ivory);S(side*8,28,46,3,brass);
     R(side*11,0,35,side*32,-5,56,4,dark);R(side*32,-5,56,side*63,-15,30,3,brass);
     repeat(7,j=>R(side*(15+5*j),0,36+16*Math.sin(j*.4),side*(24+5*j),-29,19+6*Math.sin(j*2),4,tint));
     R(side*8,0,24,side*16,17,4,6,dark);G(side*16,17,3,6,11,3,ivory);
   }L(0,23,46,21,brass);break;
 default:S(0,0,15,15,tint);
 }
}

export function figure({box:B,cyl:C,ball:S,rod:R,gem:G,limb},kit,c,n){
 const skin=['#e49964','#ffca8b','#995131','#f2af74','#e0ad7d'][n%5];
 const hair=['#463337','#995635','#d7a35a','#523245','#463633','#b86742'][n%6];
 for(const d of [-1,1]){
   limb(d);
   R(3*d,0,7,4*d,1,2,2.7,dark);
   S(4*d,2,2,3.4,'#452b22',.67);
   B(4*d,2,3,5,6,1,wood);
 }
 limb(0);
 C(0,0,5,8,12,c,8,6);
 B(0,0,9,16,12,2,wood);B(0,7,9,4,1,3,brass);
 S(0,0,20,8,skin,1.04);S(0,-2,23,8,hair,.7);
 C(0,0,15,7.9,2,ivory,9);
 for(const d of [-1,1]){
   S(6*d,1,21,2.35,hair,1.58);
   S(3*d,6.6,18.3,1.52,'#cf7662',.63);
   if(n%3===1)S(d*6,-5,19,3.4,hair,1.49);
 }
 for(const side of [-1,1]){
   S(side*8,0,14,4,c);R(side*8,0,14,side*9,5,10,2.6,skin);
   S(side*3,7,20,1.26,dark);S(side*3-.39,7.94,20.45,.41,ivory);
 }
 if(kit==='knight'||kit==='archer'){
   C(0,0,23,9,6,kit==='knight'?slate:c,10,6);
   B(0,5,22,18,6,2,brass);S(0,-3,29,4,c,1.35);
   if(kit==='knight'){R(9,6,10,13,6,29,1.8,frost);B(10,6,14,9,2,2,brass);S(-10,7,12,6,slate,1.33);G(-10,12,13,3,2,5,c);}
   else{R(-10,4,3,-13,6,18,1.5,wood);R(-13,6,18,-7,4,30,1.5,wood);R(-10,4,3,-7,4,30,.4,ivory);}
 }else if(kit==='mage'){
   C(0,0,25,12,2,brass);C(0,-1,26,9,14,c,9,1);R(9,6,5,13,5,29,1.5,wood);G(13,5,30,3,3,5,frost);
 }else{
   const hat=kit==='sailor'||kit==='chef'?ivory:kit==='farmer'?brass:c;
   C(0,0,24,kit==='farmer'?13:10,2,hat);C(0,0,26,7,kit==='chef'?8:5,hat,10,6);
   B(0,7,26,9,2,2,c);
   if(kit==='miner'){
     C(0,0,30,5,3,brass,8);
     S(0,8,28,3,brass);S(0,10,28,2,ivory);
   }else if(kit==='chef'){
     for(const i of [-1,0,1])S(4*i,0,33,4.9,'#fff6de');
     R(-7,4,10,-13,6,24,.9,slate);S(-13,6,24,2.9,slate);
   }else if(kit==='farmer'){
     C(0,0,26.5,7.6,2,c,10);
     S(-7,0,29,2.7,'#fff7ed');S(-7,1,30,1.5,'#e56636');
     R(-6,5,14,-3,7,10,.85,'#28486b');R(6,5,14,3,7,10,.85,'#28486b');
   }else if(kit==='sailor'){
     B(0,-1,29,14,10,2,'#f5efe0');B(0,7,30,4,1,3,brass);
     C(0,0,13,7.5,2,'#20355a',9);
   }
   if(kit==='miner'||kit==='farmer'){
     R(10,5,3,13,7,23,1.3,wood);B(13,7,22,10,4,3,slate);
   }else B(-8,4,10,5,7,7,brass);
 }
}
