// Port figurines. Local +Z faces the audience. Tilt the little masks up
// towards the broadcast camera so their eyes still show at 30px wide.
const gold='#ffb52d', lemon='#ffed98', navy='#112348', milk='#fff6dc', coral='#ff7167'
const sides=[-1,1], tau=2*Math.PI

// Flat enamel details have no hidden caps or backs.
function spot(k,point,x,y,r,colour,n=10){
  const at=i=>point(x+r*Math.cos(i*tau/n),y+r*Math.sin(i*tau/n))
  const centre=point(x,y)
  for(let i=0;i<n;i++)k.tri(centre,at(i),at(i+1),colour)
}

export function pawn(k,style,accent){
  k.cyl(0,1.25,0,16.5,15,2.5,navy,14)
  k.cyl(0,3.8,0,15,16.5,2.6,gold,14)
  k.cyl(0,6,0,12,15,2,lemon,14)
  k.cyl(0,11,0,7,12,9,accent)
  k.cyl(0,15,0,9,9,3,gold,10)
  k.ball(0,24,0,13,12,12,accent)
  // Each hat or pair of ears changes the silhouette above the head.
  if(style===0){
    for(const s of sides){
      k.cyl(s*9,35,-4,0,6.2,14,accent,4,-.3,0,-s*.21)
      k.tri([s*9-3,31,1],[s*9+3,31,1],[s*10,40,-4],coral)
    }
  }else if(style===1){
    for(const s of sides)k.ball(6*s,36,-6,4.6,9.8,4.3,accent)
  }else if(style===2){
    k.cyl(0,35,-6,9,7,5,gold,10)
    for(let i=0;i<5;i++){
      const a=tau*(i+.5)/5
      k.cyl(Math.sin(a)*7,40,-6+Math.cos(a)*7,0,4,9,lemon,5)
    }
    k.cyl(0,38,-6,2.9,3.8,3,coral,6)
  }else if(style===3){
    for(const s of sides)k.ball(s*10,34,-5,5.9,6.2,5.7,accent)
  }else if(style===4){
    for(const s of sides){
      k.bar(s*7,30,-4,s*12,39,-6,1.5,navy,5)
      k.cyl(s*12,39,-6,3.3,3.3,5,gold,8,Math.PI/4)
      k.cyl(s*12,41,-4,2.2,2.2,2,navy,8,Math.PI/4)
    }
  }else{
    k.cyl(0,35,-5,9,10,3,navy,10,-.27)
    k.cyl(0,38,-6,11,9,4,milk,10,-.27)
    k.cyl(0,41,-6.5,7,11,2,milk,10,-.27)
    k.cyl(0,43,-7,3,3,3,gold,8)
  }
  // Gold rim and a little ceramic face with a glazed specular dot.
  const face=(x,y,d=12.5)=>[x,24+y*.8+d*.6,d*.8-y*.6]
  k.cyl(...face(0,0,9),10.4,8.5,6,gold,14,Math.atan2(.8,.6))
  spot(k,(x,y)=>face(x,y,12.15),0,0,9.1,milk,16)
  for(const s of sides){
    spot(k,face,s*4,.7,2,navy)
    spot(k,(x,y)=>face(x,y,12.8),s*4-.48,1.5,.63,'#ffffff',5)
    if(style===1||style===3)spot(k,face,s*5.4,-2.4,1.2,'#ffa893',6)
  }
  k.tri(face(-2,-1.3),face(0,-3.7),face(2,-1.3),coral)
}

// [top, front, right]. These are rotations of one physical die.
const faces=[[1,2,3],[2,6,3],[3,2,6],[4,2,1],[5,1,3],[6,5,3]]
const pips=[
  [[0,0]],
  [[-1,-1],[1,1]],
  [[-1,-1],[0,0],[1,1]],
  [[-1,-1],[1,1],[-1,1],[1,-1]],
  [[-1,-1],[1,1],[-1,1],[1,-1],[0,0]],
  [[-1,-1],[1,1],[-1,1],[1,-1],[-1,0],[1,0]],
]

// Project the margins of the six square faces onto a shared rounded box.
// Mirroring both local X and the normal keeps every triangle facing out.
function side(k,point,count){
  const grid=[-34.5,-31,-28.4,-26,26,28.4,31,34.5]
  const round=(x,y)=>{
    const a=Math.max(-26,Math.min(x,26)),b=Math.max(-26,Math.min(y,26))
    const scale=8.5/Math.hypot(x-a,y-b,8.5)
    return point(a+(x-a)*scale,b+(y-b)*scale,26+8.5*scale)
  }
  const ivory='#fff7e0'
  for(let i=1;i<grid.length;i++){
    for(let j=1;j<grid.length;j++){
      const a=round(grid[i-1],grid[j-1]),b=round(grid[i],grid[j-1])
      const c=round(grid[i],grid[j]),d=round(grid[i-1],grid[j])
      k.tri(a,b,c,ivory)
      k.tri(a,c,d,ivory)
    }
  }
  for(const [x,y] of pips[count-1]){
    const radius=count===1?8:5.5
    spot(k,(u,v)=>point(u,v,34.7),x*18.5,y*18.5-.35,radius+1,'#c0bec3',16)
    spot(k,(u,v)=>point(u,v,35),x*18.5,y*18.5,radius,navy,16)
  }
}

export function die(k,face){
  const [top,front,right]=faces[face-1]
  for(const s of sides){
    side(k,(u,v,d)=>[s*u,s*d,-v],s>0?top:7-top)
    side(k,(u,v,d)=>[s*u,v,s*d],s>0?front:7-front)
    side(k,(u,v,d)=>[s*d,v,-s*u],s>0?right:7-right)
  }
}
