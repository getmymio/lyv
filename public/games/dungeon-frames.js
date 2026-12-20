export const heroHeight=34;
const heroes=['warden','seeker','mender','ranger'],paths=['base','force','grace'];
const frames={
 Arachnid:[3,2,408,386],Wyrm:[427,0,814,375],Golem:[838,0,1254,387],
 Wraith:[3,386,369,826],Dragon:[370,376,855,794],loot:[858,393,1254,781],
 chest:[12,833,413,1236],crystal:[452,794,775,1245],portal:[840,785,1239,1246]
};
export function frame(key){
 const [,kind,path]=key.split(':');
 if(!path)return frames[kind];
 const x=heroes.indexOf(kind)*362,y=paths.indexOf(path)*362;
 return [x+1,y+1,x+361,y+360];
}

export function vaultImage(key,x,y,size){
 const [x0,y0,x1,y1]=frame(key),w=x1-x0,h=y1-y0;
 const width=size*w/h,person=key.split(':').length>2;
 const art=person?'party':'vault',scale=key.endsWith(':right')?-1:1;
 return `<g transform="translate(${x} ${y}) scale(${scale} 1)"><ellipse rx="${size*.39}" ry="${size*.11}" fill="#09060c85"/>
   <svg x="${-width/2}" y="${-size}" width="${width}" height="${size}" viewBox="${x0} ${y0} ${w} ${h}" overflow="hidden">
     <image href="/games/dungeon-${art}.png" width="${person?1448:1254}" height="${person?1086:1254}"/>
   </svg></g>`;
}
