const el=id=>document.getElementById(id);
const distance=(a,b)=>Math.hypot(a.e-b.e,a.n-b.n);
const km=d=>(d/1000).toFixed(d<1000?3:2);
async function read(url,signal,body){
  const r=await fetch(url,{signal:AbortSignal.any([signal,AbortSignal.timeout(45000)]),...(body?{method:'POST',body}:{})});
  if(!r.ok)throw Error('Dienst nicht erreichbar (HTTP '+r.status+')');
  return r;
}
export async function sample(legs,signal){
  const data=[];
  let total=0;
  for(const {points} of legs){
    for(let i=0;i<points.length-1;i+=3999){
      const line=points.slice(i,i+4000).filter((p,j,a)=>!j||distance(p,a[j-1])>0);
      const length=line.reduce((v,p,j)=>j?v+distance(line[j-1],p):0,0);
      if(length<0.1)continue;
      const q=new URLSearchParams({sr:2056,nb_points:Math.min(800,Math.max(50,Math.ceil(length/5))),
        geom:JSON.stringify({type:'LineString',coordinates:line.map(p=>[p.e,p.n])})});
      const url='https://api3.geo.admin.ch/rest/services/profile.json';
      const response=await (q.toString().length<1800?read(url+'?'+q,signal):read(url,signal,q));
      const rows=await response.json();
      if(!Array.isArray(rows)||rows.length<2||Math.abs(rows.at(-1).dist-length)>Math.max(1,length*.002))
        throw Error('Unvollständige Profilstrecke.');
      for(const row of rows){
        const h=row.alts?.COMB,d=total+row.dist;
        if(!Number.isFinite(h)||h< -500||h>9000||!Number.isFinite(d))throw Error('Höhenwerte fehlen. Bitte den Kartenausschnitt prüfen.');
        if(!data.length||d>data.at(-1).d)data.push({d,h});
      }
      total+=length;
    }
  }
  if(data.length<2)throw Error('Strecke zu kurz.');
  return data;
}
function routePage(data){
  const map=null,solution=true;
  const c=document.createElement('canvas');
  c.width=2100;c.height=map?2970:1170;
  const g=c.getContext('2d'),ink='#16324a',teal='#006962',red='#b82345';
  g.fillStyle='white';g.fillRect(0,0,c.width,c.height);
  function text(t,x,y,size=32,color=ink,align='left',weight=400){
    g.font=weight+' '+size+'px Arial,sans-serif';g.textAlign=align;g.fillStyle=color;g.fillText(t,x,y);
  }
  function line(x,y,u,v,color=ink,width=3){
    g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.strokeStyle=color;g.lineWidth=width;g.stroke();
  }
  const end=data.at(-1).d,unit=end<1000?'m':'km';
  const fmt=d=>unit==='m'?+d.toFixed(2):+(d/1000).toFixed(3);
  let min=Infinity,max=-Infinity,up=0,down=0;
  data.forEach(({h},i)=>{
    min=Math.min(min,h);max=Math.max(max,h);
    if(i){const delta=h-data[i-1].h;up+=Math.max(delta,0);down+=Math.max(-delta,0)}
  });
  text(map?(solution?'02    /    LÖSUNG':'01    /    ARBEITSBLATT'):'WEG    /    GELÄNDEPROFIL',90,90,32,teal,'left',700);
  text(map?'Höhenprofil von A nach B':'Höhenprofil der Route',90,185,74,ink,'left',700);
  text(fmt(end)+' '+unit,2010,185,56,teal,'right',700);
  text('Tiefster Punkt  '+Math.round(min)+' m      Höchster Punkt  '+Math.round(max)+' m      Aufstieg  ≈ '+Math.round(up)+' m      Abstieg  ≈ '+Math.round(down)+' m',90,268,36);
  const top=map?2010:380,bottom=top+(map?680:540),left=220,right=1960;
  const step=[1,2,5,10,20,25,50,100,200,250,500,1000,2000].find(v=>v*8>=max-min);
  const low=Math.floor(min/step)*step-step,rows=Math.max(5,Math.ceil((max-low)/step)+1);
  const X=d=>left+d/end*(right-left),Y=h=>bottom-(h-low)/(rows*step)*(bottom-top);
  text('Höhe in m ü. M.',90,top-38,34,teal,'left',700);
  for(let i=0;i<=rows*5;i++){
    const y=bottom-i/(rows*5)*(bottom-top);
    line(left,y,right,y,i%5?'#dae4e9':'#8da6b2',i%5?1.5:3);
    if(!(i%5))text(low+i/5*step,left-20,y+11,32,ink,'right');
  }
  for(let i=0;i<=50;i++){
    const x=X(end*i/50);
    line(x,top,x,bottom,i%5?'#dae4e9':'#8da6b2',i%5?1.5:3);
    if(!(i%5))text(fmt(end*i/50),x,bottom+49,31,ink,'center');
  }
  if(solution){
    g.beginPath();data.forEach(({d,h})=>g.lineTo(X(d),Y(h)));
    g.strokeStyle=teal;g.lineWidth=7;g.stroke();
    g.lineTo(right,bottom);g.lineTo(left,bottom);g.closePath();g.fillStyle='#00857524';g.fill();
  }
  line(left,top,left,bottom);line(left,bottom,right,bottom);
  text(map?'A':'Start',left,bottom+103,36,red,'center',700);
  text(map?'B':'Ziel',right,bottom+103,36,red,'center',700);
  text('Distanz in '+unit,1090,bottom+103,34,ink,'center');
  text('Geländehöhen   © swisstopo'+(map?'':'     ·     Route   © OpenStreetMap-Mitwirkende')+'     ·     Achsen unabhängig skaliert',90,c.height-55,28);
  return c;
}
export function install({layoutNow,routes,move,busy}){
  const canvas=el('preview'),button=el('cut'),hint=el('cutHint'),initial=hint.textContent;
  const dialog=document.createElement('dialog');
  dialog.style.cssText='width:min(94vw,980px);border:0;border-radius:14px;padding:18px;background:#edf3f7;color:#16324a';
  dialog.innerHTML='<div style="position:sticky;top:0;background:#edf3f7;padding:8px;display:flex;gap:8px;flex-wrap:wrap"><button autofocus>Schliessen</button><span></span></div><p role="status"></p><div></div>';
  document.body.append(dialog);
  const actions=dialog.querySelector('span'),msg=dialog.querySelector('p'),pages=dialog.lastChild;
  let controller,selected;
  dialog.querySelector('button').onclick=()=>dialog.close();
  dialog.onclose=()=>{controller?.abort();if(selected)selected.checked=false;pages.replaceChildren();actions.replaceChildren()};
  dialog.addEventListener('keydown',e=>e.stopPropagation());
  function action(label,fn){
    const b=document.createElement('button');b.textContent=label;b.onclick=fn;b.style.margin='3px';actions.append(b);
  }
  async function show(legs,box,cached){
    selected=box;
    const signal=(controller=new AbortController()).signal;
    msg.textContent='Geländehöhen werden geladen …';actions.replaceChildren();pages.replaceChildren();
    if(!dialog.open)dialog.showModal();
    try{
      const points=legs[0].points;
      const map=!box;
      let sheets;
      if(map){
        const {terrain,worksheets}=await import('./worksheet.mjs?v=3.8.2');
        cached??=await terrain(points,signal,t=>msg.textContent=t);
        signal.throwIfAborted();
        const controls=document.createElement('div');
        controls.style.cssText='display:flex;align-items:center;gap:12px;flex-wrap:wrap';
        const inputs=['cutStep','cutFactor'].map(id=>{
          const label=el(id).parentElement.cloneNode(true),input=label.querySelector('select,input');
          input.removeAttribute('id');input.value=el(id).value;input.style.width='90px';controls.append(label);return input;
        });
        const apply=document.createElement('button');apply.textContent='Neu zeichnen';
        apply.onclick=()=>{el('cutStep').value=inputs[0].value;el('cutFactor').value=inputs[1].value;show(legs,box,cached)};
        controls.append(apply);actions.append(controls);
        const result=worksheets(cached,+inputs[0].value,+inputs[1].value);
        sheets=result.sheets;
        msg.textContent=result.count+' Schnittpunkte · '+(result.spacing/10).toFixed(1)+' mm Linienabstand auf A4. Die Lösung verbindet nur nachweisbare Schnittpunkte.'+(result.spacing<38?' Für mehr Platz Äquidistanz oder Überhöhung erhöhen.':'');
      }else{
        const data=await sample(legs,signal);signal.throwIfAborted();
        sheets=[routePage(data)];
        msg.textContent='Gelände entlang aller Etappen. Bei Brücken und Tunneln kann die Weghöhe abweichen.';
      }
      sheets.forEach((c,i)=>{
        const title=map?['Arbeitsblatt','Lösung'][i]:'Wegprofil';
        c.style.cssText='width:100%;height:auto;margin-bottom:16px';pages.append(c);
        action(title+' PNG',()=>{
          const a=document.createElement('a');a.download=title+'.png';a.href=c.toDataURL();a.click();
        });
      });
      if(map&&window.jspdf?.jsPDF)action('Beide Seiten PDF',()=>{
        const pdf=new window.jspdf.jsPDF();
        sheets.forEach((c,i)=>{if(i)pdf.addPage();pdf.addImage(c.toDataURL('image/jpeg',.96),'JPEG',0,0,210,297)});
        pdf.save('Hoehenprofil.pdf');
      });
    }catch(err){
      if(signal.aborted)return;
      msg.textContent='Profil konnte nicht erstellt werden. '+err.message;
      if(!cached)action('Erneut versuchen',()=>show(legs,box));
    }
  }
  const list=el('drawingItems');
  function checks(){
    routes().forEach((route,i)=>{
      const label=list.children[i]?.querySelector('span');
      if(!label||label.querySelector('input'))return;
      const wrap=document.createElement('label');
      wrap.className='checkline';wrap.innerHTML='<input type="checkbox"> Höhenprofil';
      const checkbox=wrap.firstChild;
      checkbox.onchange=()=>{if(checkbox.checked)show(route.legs,checkbox)};
      label.append(wrap);
    });
  }
  new MutationObserver(checks).observe(list,{childList:true});checks();
  const overlay=document.createElementNS('http://www.w3.org/2000/svg','svg');
  overlay.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
  el('sheet').append(overlay);
  let active=false,start;
  function stop(){
    active=false;start=null;overlay.replaceChildren();button.textContent='Schnittlinie zeichnen';
    hint.textContent=initial;canvas.style.cursor='';
  }
  button.disabled=false;
  button.onclick=()=>{
    if(active)return stop();
    if(busy()){hint.textContent='Bitte die laufende Berechnung abwarten.';return}
    move();active=true;button.textContent='Abbrechen';hint.textContent='Startpunkt A anklicken. Esc bricht ab.';canvas.style.cursor='crosshair';
  };
  el('profiles').addEventListener('toggle',()=>{if(!el('profiles').open)stop()});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&active)stop()});
  canvas.addEventListener('pointerdown',e=>{if(active)e.stopImmediatePropagation()},true);
  canvas.addEventListener('wheel',e=>{if(active){e.preventDefault();e.stopImmediatePropagation()}},{capture:true,passive:false});
  function paint(event){
    if(!active||!start)return;
    const r=canvas.getBoundingClientRect(),o=overlay.getBoundingClientRect(),l=layoutNow();
    const x=r.left-o.left+(l.margin+(start.e-l.b.minE)*1000/l.scale)*r.width/l.w;
    const y=r.top-o.top+(l.margin+(l.b.maxN-start.n)*1000/l.scale)*r.height/l.h;
    overlay.innerHTML='<line stroke="#bd1740" stroke-width="3" x1="'+x+'" y1="'+y+'" x2="'+(event.clientX-o.left)+'" y2="'+(event.clientY-o.top)+'"/><circle cx="'+x+'" cy="'+y+'" r="6" fill="#bd1740" stroke="white"/>';
  }
  canvas.addEventListener('pointermove',paint);
  canvas.addEventListener('click',event=>{
    if(!active)return;
    event.stopImmediatePropagation();
    const r=canvas.getBoundingClientRect(),l=layoutNow();
    const x=(event.clientX-r.left)*l.w/r.width-l.margin,y=(event.clientY-r.top)*l.h/r.height-l.margin;
    if(x<0||x>l.innerW||y<0||y>l.innerH){hint.textContent='Bitte innerhalb der Karte klicken.';return}
    const p={e:l.b.minE+x*l.scale/1000,n:l.b.maxN-y*l.scale/1000};
    if(!start){start=p;paint(event);hint.textContent='Endpunkt B anklicken.';return}
    if(distance(start,p)<1){hint.textContent='Mindestens 1 m Abstand wählen.';return}
    const points=[start,p];stop();show([{points}]);
  },true);
}
