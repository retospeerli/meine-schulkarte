// Bundesamt für Verkehr (BAV), Schienennetz und Haltestellen des öffentlichen Verkehrs.
// https://data.geo.admin.ch/ch.bav.schienennetz/ · https://data.geo.admin.ch/ch.bav.haltestellen-oev/
import data from './bahnnetz.mjs?v=3.8.4';
import {shortestGraphPath,routeDistance} from './routing.mjs?v=3.8';
const [stops,segments,transfers]=data;
export const stations=stops.map(([id,name,e,n,kind])=>({id,name,e,n,kind})).sort((a,b)=>a.name.localeCompare(b.name,'de-CH'));
const nodes=new Map(),graph=new Map();
function add(id,point){
  if(!nodes.has(id)){nodes.set(id,point);graph.set(id,[])}
}
function link(a,b,w){
  graph.get(a).push({to:b,w});graph.get(b).push({to:a,w});
}
// Each intermediate graph vertex represents one entire surveyed segment.
// Only BAV junction IDs connect lines, never crossings in the map image.
segments.forEach(([a,b,xy],i)=>{
  if(xy.length<4)return;
  const id=-1-i;
  const start={e:xy[0],n:xy[1]},end={e:xy.at(-2),n:xy.at(-1)};
  add(a,{id:a,...start});add(b,{id:b,...end});
  const delta=(node,p)=>Math.hypot(nodes.get(node).e-p.e,nodes.get(node).n-p.n);
  if(delta(a,start)>400||delta(b,end)>400)return;
  let length=0;
  for(let j=2;j<xy.length;j+=2)length+=Math.hypot(xy[j]-xy[j-2],xy[j+1]-xy[j-1]);
  add(id,{a,b,xy});link(a,id,length/2);link(id,b,length/2);
});
for(const [a,b] of transfers){
  if(nodes.has(a)&&nodes.has(b))link(a,b,3000);
}
export function nearest(p,kind='rail'){
  let best,d=Infinity;
  for(const s of stations){
    if(s.kind!==kind)continue;
    const r=Math.hypot(s.e-p.e,s.n-p.n);
    if(r<d){best=s;d=r}
  }
  if(d>1500)throw Error('Kein Bahnhof im Umkreis von 1,5 km. Bahnhof über den Namen wählen.');
  return best;
}
export function railLeg(from,to){
  if(from.id===to.id)throw Error('Beide Klicks liegen beim Bahnhof '+from.name+'. Anderen Bahnhof wählen.');
  const route=shortestGraphPath({nodes,graph},from.id,to.id);
  if(!route)throw Error('Keine durchgehende Bahnstrecke zwischen '+from.name+' und '+to.name+' im BAV-Netz.');
  const legs=[];
  let points=[];
  function finish(){
    if(points.length>1)legs.push({points,distance:routeDistance(points),source:'BAV · Bahnnetz'});
    points=[];
  }
  for(let j=1;j<route.points.length;j++){
    const {xy,a}=route.points[j];
    if(!xy){if(!route.points[j-1].xy)finish();continue}
    const forward=route.points[j-1].id===a;
    for(let k=0;k<xy.length;k+=2){
      const i=forward?k:xy.length-2-k;
      const e=xy[i],n=xy[i+1],last=points.at(-1);
      if(k===0&&last&&Math.hypot(last.e-e,last.n-n)>3)finish();
      if(!points.length||e!==last.e||n!==last.n)points.push({e,n});
    }
  }
  finish();
  if(!legs.length)throw Error('Beide Punkte liegen an derselben Umsteigestelle. Anderes Ziel wählen.');
  return {legs,distance:legs.reduce((d,l)=>d+l.distance,0),source:'BAV · Bahnnetz',snappedStops:[from.name,to.name]};
}
export const loadedSegments=[...nodes.values()].filter(v=>v.xy).length;

// Select a real section, including segments with no passenger stop.
export function sectionAt(p){
  let best=400**2,selected;
  for(const [, ,xy] of segments){
    for(let i=2;i<xy.length;i+=2){
      const x=xy[i-2],y=xy[i-1],dx=xy[i]-x,dy=xy[i+1]-y;
      const t=Math.min(1,Math.max(0,((p.e-x)*dx+(p.n-y)*dy)/(dx*dx+dy*dy||1)));
      const cost=(p.e-x-dx*t)**2+(p.n-y-dy*t)**2;
      if(cost<best){best=cost;selected=xy}
    }
  }
  if(!selected)throw Error('Kein Streckenabschnitt innerhalb von 400 m. Bitte näher an die Linie klicken.');
  const points=[];
  for(let i=0;i<selected.length;i+=2)points.push({e:selected[i],n:selected[i+1]});
  return {points,distance:routeDistance(points),source:'BAV · Bahnnetz'};
}
