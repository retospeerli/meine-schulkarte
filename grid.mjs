/** Optional batteship-style game grid aligned to the official LV95 coordinate net. */
export function alphaLabel(index){
  let n=Math.max(0,Math.floor(index)),s='';
  do{s=String.fromCharCode(65+(n%26))+s;n=Math.floor(n/26)-1;}while(n>=0);
  return s;
}
export function buildGameGrid(layout,enabled,step){
  const spacing=Number(step);
  if(!enabled||!Number.isFinite(spacing)||spacing<100)return null;
  const b=layout.b;
  const minE=b.minE,maxE=b.maxE,minN=b.minN,maxN=b.maxN;
  const eStart=Math.ceil(minE/spacing)*spacing;
  const eEnd=Math.floor(maxE/spacing)*spacing;
  const nStart=Math.ceil(minN/spacing)*spacing;
  const nEnd=Math.floor(maxN/spacing)*spacing;
  const xEdges=[minE];
  for(let e=eStart;e<=eEnd+1e-9;e+=spacing){if(e>minE+1e-9&&e<maxE-1e-9)xEdges.push(+e.toFixed(6));}
  xEdges.push(maxE);
  const yEdges=[maxN];
  for(let n=nEnd;n>=nStart-1e-9;n-=spacing){if(n<maxN-1e-9&&n>minN+1e-9)yEdges.push(+n.toFixed(6));}
  yEdges.push(minN);
  const vertical=[];for(let e=eStart;e<=eEnd+1e-9;e+=spacing)vertical.push(+e.toFixed(6));
  const horizontal=[];for(let n=nStart;n<=nEnd+1e-9;n+=spacing)horizontal.push(+n.toFixed(6));
  const cols=[];for(let i=0;i<xEdges.length-1;i++)cols.push({label:alphaLabel(i),e0:xEdges[i],e1:xEdges[i+1],center:(xEdges[i]+xEdges[i+1])/2});
  const rows=[];for(let i=0;i<yEdges.length-1;i++)rows.push({label:String(i+1),n0:yEdges[i],n1:yEdges[i+1],center:(yEdges[i]+yEdges[i+1])/2});
  return {spacing,vertical,horizontal,cols,rows};
}
export function drawGameGridCanvas(ctx,layout,grid,{lineColor='rgba(45,61,84,0.55)',textColor='#2d3d54'}={}){
  if(!grid)return;
  const topMargin=layout.margin,leftMargin=layout.margin;
  ctx.save();
  ctx.beginPath();ctx.rect(layout.margin,layout.margin,layout.innerW,layout.innerH);ctx.clip();
  ctx.strokeStyle=lineColor;ctx.lineWidth=.14;
  for(const e of grid.vertical){
    const x=layout.margin+(e-layout.b.minE)*1000/layout.scale;
    ctx.beginPath();ctx.moveTo(x,layout.margin);ctx.lineTo(x,layout.margin+layout.innerH);ctx.stroke();
  }
  for(const n of grid.horizontal){
    const y=layout.margin+(layout.b.maxN-n)*1000/layout.scale;
    ctx.beginPath();ctx.moveTo(layout.margin,y);ctx.lineTo(layout.margin+layout.innerW,y);ctx.stroke();
  }
  ctx.restore();
  const colYTop=topMargin>=5?layout.margin*0.5:layout.margin+2.2;
  const colYBottom=topMargin>=5?layout.margin+layout.innerH+layout.margin*0.5:layout.margin+layout.innerH-2.2;
  const rowXLeft=leftMargin>=5?layout.margin*0.5:layout.margin+2.2;
  const rowXRight=leftMargin>=5?layout.margin+layout.innerW+layout.margin*0.5:layout.margin+layout.innerW-2.2;
  ctx.save();
  ctx.font='3.1px system-ui,sans-serif';ctx.fillStyle=textColor;ctx.textAlign='center';ctx.textBaseline='middle';
  for(const col of grid.cols){
    const x=layout.margin+(col.center-layout.b.minE)*1000/layout.scale;
    ctx.fillText(col.label,x,colYTop);ctx.fillText(col.label,x,colYBottom);
  }
  for(const row of grid.rows){
    const y=layout.margin+(layout.b.maxN-row.center)*1000/layout.scale;
    ctx.fillText(row.label,rowXLeft,y);ctx.fillText(row.label,rowXRight,y);
  }
  ctx.restore();
}
export function drawGameGridPdf(pdf,layout,grid){
  if(!grid)return;
  pdf.saveGraphicsState?.();
  pdf.setDrawColor(45,61,84);pdf.setTextColor(45,61,84);pdf.setLineWidth(0.15);
  for(const e of grid.vertical){
    const x=layout.margin+(e-layout.b.minE)*1000/layout.scale;
    pdf.line(x,layout.margin,x,layout.margin+layout.innerH);
  }
  for(const n of grid.horizontal){
    const y=layout.margin+(layout.b.maxN-n)*1000/layout.scale;
    pdf.line(layout.margin,y,layout.margin+layout.innerW,y);
  }
  pdf.setFont('helvetica','normal');pdf.setFontSize(8);
  const colYTop=layout.margin>=5?layout.margin*0.55:layout.margin+2.3;
  const colYBottom=layout.margin>=5?layout.margin+layout.innerH+layout.margin*0.55:layout.margin+layout.innerH-1.8;
  const rowXLeft=layout.margin>=5?layout.margin*0.55:layout.margin+2.3;
  const rowXRight=layout.margin>=5?layout.margin+layout.innerW+layout.margin*0.55:layout.margin+layout.innerW-2.3;
  for(const col of grid.cols){
    const x=layout.margin+(col.center-layout.b.minE)*1000/layout.scale;
    pdf.text(col.label,x,colYTop,{align:'center'});
    pdf.text(col.label,x,colYBottom,{align:'center'});
  }
  for(const row of grid.rows){
    const y=layout.margin+(layout.b.maxN-row.center)*1000/layout.scale+1.4;
    pdf.text(row.label,rowXLeft,y,{align:'center'});
    pdf.text(row.label,rowXRight,y,{align:'center'});
  }
  pdf.restoreGraphicsState?.();
}
export async function drawGameGridStreaming(pdf,layout,grid){
  if(!grid||typeof pdf.drawLineMm!=='function'||typeof pdf.drawTextMm!=='function')return;
  for(const e of grid.vertical){
    const x=layout.margin+(e-layout.b.minE)*1000/layout.scale;
    await pdf.drawLineMm(x,layout.margin,x,layout.margin+layout.innerH,{rgb:[45,61,84],widthPt:.32});
  }
  for(const n of grid.horizontal){
    const y=layout.margin+(layout.b.maxN-n)*1000/layout.scale;
    await pdf.drawLineMm(layout.margin,y,layout.margin+layout.innerW,y,{rgb:[45,61,84],widthPt:.32});
  }
  const colYTop=layout.margin>=5?layout.margin*0.55:layout.margin+2.3;
  const colYBottom=layout.margin>=5?layout.margin+layout.innerH+layout.margin*0.55:layout.margin+layout.innerH-1.8;
  const rowXLeft=layout.margin>=5?layout.margin*0.55:layout.margin+2.3;
  const rowXRight=layout.margin>=5?layout.margin+layout.innerW+layout.margin*0.55:layout.margin+layout.innerW-2.3;
  for(const col of grid.cols){
    const x=layout.margin+(col.center-layout.b.minE)*1000/layout.scale;
    await pdf.drawTextMm(col.label,x,colYTop,{align:'center',sizePt:8,rgb:[45,61,84]});
    await pdf.drawTextMm(col.label,x,colYBottom,{align:'center',sizePt:8,rgb:[45,61,84]});
  }
  for(const row of grid.rows){
    const y=layout.margin+(layout.b.maxN-row.center)*1000/layout.scale+1.1;
    await pdf.drawTextMm(row.label,rowXLeft,y,{align:'center',sizePt:8,rgb:[45,61,84]});
    await pdf.drawTextMm(row.label,rowXRight,y,{align:'center',sizePt:8,rgb:[45,61,84]});
  }
}
