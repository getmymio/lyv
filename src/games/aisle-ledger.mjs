import {rules as r} from './aisle-rules.mjs';

export function openLedger(){
  return {units:[],sold:0,gross:0,refunds:0,credits:0,laneMs:0};
}
export function addLot(book,lot,dept){
  const units=[];
  for(let i=0;i<6;i++){
    const u={id:book.units.length,lot,dept,where:'dock'};
    book.units.push(u);
    units.push(u);
  }
  return units;
}
export function move(unit,from,to){
  if(!unit||unit.where!==from)return false;
  unit.where=to;
  return true;
}
export function sell(book,unit,price){
  if(!move(unit,'basket','sold'))return false;
  unit.paid=price;
  book.sold++;
  book.gross+=price;
  return true;
}
export function refund(book,u){
  if(u.where!=='sold'||u.paid!==r.price)return false;
  book.refunds+=r.price-r.deal;
  u.paid=r.deal;
  return true;
}
export function credit(book,u){
  if(u.where!=='short'||u.credited)return false;
  u.credited=true;
  book.credits+=r.cost;
  return true;
}
export function receipt(book,notices,connected){
  const {units,sold,gross,credits,refunds,laneMs}=book;
  const requested=units.length, required=Math.ceil(requested*r.service/100);
  let safe=0,waste=0,lost=0;
  for(const u of units){
    if(u.where==='waste'||u.where==='held')waste++;
    else if(u.where==='stolen'||u.where==='short')lost++;
    else if(u.where!=='sold')safe++;
  }
  const salvage=safe*r.salvage, cost=requested*r.cost, rent=requested?r.rent:0, fees=Math.floor(laneMs/1000);
  const profit=gross-refunds+credits+salvage-cost-rent-fees;
  const won=!!connected&&!notices&&profit>0&&sold>=required&&requested>=6*r.minimum;
  return {sold,requested,required,service:requested?Math.floor(sold*100/requested):0,
    gross,credits,refunds,salvage,waste,lost,cost,rent,fees,profit,won};
}
