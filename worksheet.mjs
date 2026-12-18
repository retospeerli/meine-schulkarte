import {getHeightGrid} from './heights.mjs?v=3.8';
import {computeContours} from './contours.mjs?v=3.8';
import {wmsGetMapUrl} from './mapservice.mjs?v=3.3';
const left=240,right=1860,width=right-left,half=490*2/3,mid=315+half;
export const mapBottom=mid+half,profileTop=mapBottom+80;
const room=2770-profileTop;
export function profileFrame(scale,lo,hi,factor){
  return {top:profileTop,bottom:profileTop+(hi-lo)*scale*factor,Y:h=>profileTop+(hi-h)*scale*factor};
}
// Keep the printed colours of water and woodland. Dark, broad symbols
// (buildings) keep more contrast than narrow road lines and lettering.
function soften(ctx,w,h){
  const pixels=ctx.getImageData(0,0,w,h),p=pixels.data;
  const dark=new Uint8Array(w*h);
  for(let i=0;i<dark.length;i++)dark[i]=Math.max(p[4*i],p[4*i+1],p[4*i+2])<106;
  for(let i=0;i<dark.length;i++){
    const k=4*i,r=p[k],g=p[k+1],b=p[k+2];
    if((b-r>16&&b>=g-5)||(g-b>15&&g-r>6))continue;
    let opacity=.26;
    if(dark[i]){
      const thick=dark[i-w]+dark[i+w]+dark[i-1]+dark[i+1]+dark[i-w-1]+dark[i+w+1]+dark[i+w-1]+dark[i-w+1];
      opacity=thick>=6?.76:.42;
    }else if(r>b+18&&r>g+5)opacity=.09;
    for(let j=k;j<k+3;j++)p[j]=255-(255-p[j])*opacity;
  }
  ctx.putImageData(pixels,0,0);
}
async function background({bounds,scale,project},signal){
  const {minE,maxE,minN,maxN}=bounds;
  const w=Math.round((maxE-minE)*scale*2),h=Math.round((maxN-minN)*scale*2);
  let bitmap;
  for(const layer of ['ch.swisstopo.landeskarte-farbe-10','ch.swisstopo.pixelkarte-farbe-pk25.noscale']){
    try{
      const url=wmsGetMapUrl(layer,bounds,w,h,'image/png');
      const res=await fetch(url,{signal:AbortSignal.any([signal,AbortSignal.timeout(45000)])});
      if(!res.ok)throw Error('HTTP '+res.status);
      bitmap=await createImageBitmap(await res.blob());break;
    }catch(err){signal.throwIfAborted()}
  }
  if(!bitmap)throw Error('Landeskarte konnte nicht geladen werden. Bitte erneut versuchen.');
  const c=document.createElement('canvas');c.width=3840;c.height=Math.ceil(4*half);
  const ctx=c.getContext('2d');
  const [x,y]=project([minE,maxN]),[u,v]=project([maxE,maxN]),[s,t]=project([minE,minN]);
  ctx.setTransform(2*(u-x)/w,2*(v-y)/w,2*(s-x)/h,2*(t-y)/h,2*(x-90),2*(y-315));
  ctx.drawImage(bitmap,0,0,w,h);bitmap.close();ctx.resetTransform();
  soften(ctx,c.width,c.height);
  return c;
}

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
  onProgress('Landeskarte wird geladen …');
  const base=await background(geo,signal);
  return {...geo,grid,base};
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
  g.drawImage(geo.base,90,mid-half,1920,geo.base.height/2);
  for(const {height:h,paths:lines} of levels){
    const major=h%(interval*5)===0;
    g.strokeStyle=major?'#673615':'#87451c';g.lineWidth=major?5:3.5;
    for(const raw of lines){
      const path=raw.map(project),xs=intersections(path);
      g.beginPath();for(const [x,y] of path)g.lineTo(x,y);g.save();g.strokeStyle="rgba(255,255,255,.78)";g.lineWidth+=3;g.stroke();g.restore();g.stroke();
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
      if(x<155||x>1945||y<360||y>mapBottom-45||Math.abs(y-mid)<65)continue;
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
  line(left,mid,right,mid,'#ffffffaa',7);line(left,mid,right,mid,red,4);
  for(const [x,t] of [[left,'A'],[right,'B']]){
    g.fillStyle=red;g.beginPath();g.arc(x,mid,8,0,7);g.fill();
    const pos=x+(x===left?-46:46);
    g.fillStyle='white';g.beginPath();g.arc(pos,mid,30,0,7);g.fill();txt(t,pos,mid+14,40,red,'center',true);
  }
  g.restore();
  const heights=dots.map(p=>p.h),lo=Math.min(...heights),hi=Math.max(...heights);
  const rows=(hi-lo)/interval,spacing=scale*interval*factor;
  const maxFactor=Math.floor(room/(scale*Math.max(interval,hi-lo))*100)/100;
  if(!(factor>0)||spacing*Math.max(1,rows)>room)throw Error('Überhöhung verkleinern (max. '+maxFactor+'×).');
  const {top,bottom,Y}=profileFrame(scale,lo,hi,factor);
  txt('Höhenprofil A–B',90,114,68,ink,'left',true);
  txt('Strecke '+Math.round(length)+' m     ·     Äquidistanz '+interval+' m     ·     Überhöhung '+factor+'×     ·     Höhen in m ü. M.',90,245,36);
  for(let i=0;i<=rows;i++){
    const h=lo+i*interval,y=Y(h);
    line(left,y,right,y,'#889fa9',2.5);
    if(i%Math.max(1,Math.ceil(39/spacing))===0)txt(h,left-22,y+11,32,ink,'right');
  }
  line(left,top,left,bottom,ink,4);
  txt('0',left,bottom+52,32,ink,'center');
  txt('© swisstopo  ·  Landeskarte und swissALTI³D',2010,2910,27,ink,'right');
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
