import {getHeightGrid} from './heights.mjs?v=3.8';
import {computeContours} from './contours.mjs?v=3.8';
const left=240,right=1860,width=right-left,mid=805,half=490;
export function geometry([a,b]){
  const length=Math.hypot(b.e-a.e,b.n-a.n),scale=width/length;
  const u=(b.e-a.e)/length,v=(b.n-a.n)/length;
  const e=(a.e+b.e)/2,n=(a.n+b.n)/2;
  const dx=(960*Math.abs(u)+half*Math.abs(v))/scale,dy=(960*Math.abs(v)+half*Math.abs(u))/scale;
  const bounds={minE:e-dx,maxE:e+dx,minN:n-dy,maxN:n+dy};
  const project=([x,y])=>[1050+scale*((x-e)*u+(y-n)*v),mid+scale*((x-e)*v-(y-n)*u)];
  return {bounds,project,scale,length};
}
export async function terrain(points,signal,onProgress){
  const geo=geometry(points);
  const grid=await getHeightGrid(geo.bounds,Math.max(2,geo.length/350),{signal,onProgress});
  // Smooth the map before tracing. Both pages use exactly the same paths.
  const {nx,ny,values}=grid;
  for(let pass=0;pass<4;pass++){
    const old=values.slice();
    for(let j=1;j<ny-1;j++)for(let i=1;i<nx-1;i++){
      const k=j*nx+i;
      values[k]=(4*old[k]+old[k-1]+old[k+1]+old[k-nx]+old[k+nx])/8;
    }
  }
  return {...geo,grid};
}
export function intersections(path){
  const xs=[];
  for(let i=1;i<path.length;i++){
    const [a,b]=path[i-1],[c,d]=path[i];
    if((b>mid)===(d>mid))continue;
    const x=a+(c-a)*(mid-b)/(d-b);
    if(x>=left-1e-6&&x<=right+1e-6)xs.push(Math.max(left,Math.min(right,x)));
  }
  return xs;
}
export function worksheets(geo,interval,factor){
  const {grid,project,scale,length}=geo;
  const {levels}=computeContours(grid,interval);
  const map=document.createElement('canvas');map.width=2100;map.height=2970;
  const g=map.getContext('2d'),ink='#193349',red='#a51c35',teal='#006a67';
  function txt(t,x,y,size=32,color=ink,align='left',bold=false){
    g.font=(bold?'bold ':'')+size+'px Arial,sans-serif';g.fillStyle=color;g.textAlign=align;g.fillText(t,x,y);
  }
  function line(x,y,u,v,color,w){
    g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.strokeStyle=color;g.lineWidth=w;g.stroke();
  }
  g.fillStyle='white';g.fillRect(0,0,2100,2970);
  const hits=[],labels=[],paths=[];
  g.save();g.beginPath();g.rect(90,mid-half,1920,half*2);g.clip();
  g.fillStyle='#fcfbf6';g.fillRect(90,mid-half,1920,half*2);
  for(const {height:h,paths:lines} of levels){
    const major=h%(interval*5)===0;
    g.strokeStyle=major?'#795338':'#967151';g.lineWidth=major?4:2.6;
    for(const raw of lines){
      const path=raw.map(project),xs=intersections(path);
      g.beginPath();for(const [x,y] of path)g.lineTo(x,y);g.stroke();
      paths.push({path,h,xs,major});
      for(const x of xs)hits.push({x,h});
    }
  }
  hits.sort((a,b)=>a.x-b.x);
  const dots=hits.filter((p,i)=>!i||Math.abs(p.x-hits[i-1].x)>1e-5||p.h!==hits[i-1].h);
  if(dots.length<2)throw Error('Zu wenige Schnittpunkte. Kleinere Äquidistanz oder eine andere Schnittlinie wählen.');
  // Label intersected lines first, outside the construction line.
  paths.sort((a,b)=>(!!b.xs.length-!!a.xs.length)||b.major-a.major);
  for(const {path,h,xs,major} of paths){
    if(!xs.length&&!major)continue;
    const target=xs[0]??1050;
    let best,score=Infinity;
    for(const [x,y] of path){
      if(x<155||x>1945||y<360||y>1250||Math.abs(y-mid)<65)continue;
      const s=Math.abs(x-target)+Math.abs(y-mid)*.45;
      if(s>=score||labels.some(([u,v])=>Math.abs(x-u)<107&&Math.abs(y-v)<55))continue;
      best=[x,y];score=s;
    }
    if(best){
      const [x,y]=best;labels.push(best);
      g.font='bold 29px Arial';g.textAlign='center';g.strokeStyle='#fcfbf6';g.lineWidth=9;
      g.strokeText(h,x,y+10);txt(h,x,y+10,29,'#633e21','center',true);
    }
  }
  line(left,mid,right,mid,red,4);
  for(const [x,t] of [[left,'A'],[right,'B']]){
    g.fillStyle=red;g.beginPath();g.arc(x,mid,8,0,7);g.fill();
    const pos=x+(x===left?-46:46);
    g.fillStyle='white';g.beginPath();g.arc(pos,mid,30,0,7);g.fill();txt(t,pos,mid+14,40,red,'center',true);
  }
  g.restore();
  const heights=dots.map(p=>p.h),lo=Math.min(...heights),hi=Math.max(...heights);
  const rows=(hi-lo)/interval,spacing=scale*interval*factor;
  const maxFactor=Math.floor(1260/(scale*Math.max(interval,hi-lo))*100)/100;
  if(!(factor>0)||spacing*Math.max(1,rows)>1260)throw Error('Überhöhung verkleinern (max. '+maxFactor+'×).');
  const bottom=2770,top=bottom-rows*spacing,Y=h=>bottom-(h-lo)*scale*factor;
  txt('Höhenprofil A–B',90,114,68,ink,'left',true);
  txt('Strecke '+Math.round(length)+' m     ·     Äquidistanz '+interval+' m     ·     Überhöhung '+factor+'×     ·     Höhen in m ü. M.',90,245,36);
  for(let i=0;i<=rows;i++){
    const h=lo+i*interval,y=Y(h);
    line(left,y,right,y,'#889fa9',2.5);
    if(i%Math.max(1,Math.ceil(39/spacing))===0)txt(h,left-22,y+11,32,ink,'right');
  }
  line(left,top,left,bottom,ink,4);
  txt('0',left,bottom+52,32,ink,'center');
  txt('© swisstopo  ·  swissALTI³D',2010,2910,27,ink,'right');
  const blank=document.createElement('canvas');blank.width=2100;blank.height=2970;
  const ctx=blank.getContext('2d');ctx.drawImage(map,0,0);
  ctx.fillStyle=ink;ctx.font='36px Arial';ctx.fillText('Name __________________________',1310,108);
  txt('Lösung',2010,110,46,teal,'right',true);
  g.beginPath();for(const p of dots)g.lineTo(p.x,Y(p.h));
  g.strokeStyle=teal;g.lineWidth=5;g.stroke();
  for(const {x,h} of dots){
    g.fillStyle=teal;g.beginPath();g.arc(x,Y(h),7,0,7);g.fill();
  }
  return {sheets:[blank,map],count:dots.length,spacing};
}
