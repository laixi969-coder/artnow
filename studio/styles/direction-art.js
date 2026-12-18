// All drawing coordinates refer to a 1000 × 1333 design grid. Crops use source pixels.
function rect(g, x, y, w, h, color) {
  g.fillStyle=color;
  g.fillRect(x,y,w,h);
}
function path(g, points, color, fill=false, weight=2) {
  g.beginPath();
  points.forEach(([x,y],i)=>i ? g.lineTo(x,y) : g.moveTo(x,y));
  if (fill) { g.closePath(); g.fillStyle=color; g.fill(); }
  else { g.strokeStyle=color; g.lineWidth=weight; g.stroke(); }
}
function ring(g,x,y,r,color,weight=2) {
  g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.strokeStyle=color;g.lineWidth=weight;g.stroke();
}
export function photoWindow(g, image, x, y, w, h, {contain=false, zoom=1, fx=.5, fy=.5}={}) {
  if (!image) return;
  const sx=g.canvas.width/1000,sy=g.canvas.height/1333;
  const scale=(contain ? Math.min : Math.max)(w*sx/image.width,h*sy/image.height)*zoom;
  const dw=image.width*scale/sx,dh=image.height*scale/sy;
  g.save();g.beginPath();g.rect(x,y,w,h);g.clip();
  g.drawImage(image,x+(w-dw)*fx,y+(h-dh)*fy,dw,dh);g.restore();
}
function gradient(g, top, bottom, stops) {
  const grad=g.createLinearGradient(0,top,0,bottom);
  stops.forEach(([offset,color])=>grad.addColorStop(offset,color));
  return grad;
}
function oval(g,x,y,rx,ry,color) {
  g.beginPath();g.ellipse(x,y,rx,ry,0,0,2*Math.PI);g.fillStyle=color;g.fill();
}
export function contourField(g,ink,accent) {
  g.save();g.beginPath();g.rect(50,447,900,704);g.clip();
  for(let i=0;i<28;i++) {
    g.beginPath();
    for(let j=0;j<=220;j++) {
      const a=j*Math.PI/110, r=38+i*15;
      const modulation=1+.18*Math.sin(3*a+i*.015)+.09*Math.cos(5*a);
      const x=526+1.37*r*modulation*Math.cos(a);
      const y=772+r*modulation*Math.sin(a);
      if(j)g.lineTo(x,y);else g.moveTo(x,y);
    }
    g.lineWidth=i%5 ? 1.4 : 3.6;g.strokeStyle=ink;g.stroke();
  }
  g.restore();
  for(const [x,y] of [[212,839],[736,756],[641,954]]) {
    ring(g,x,y,8,accent,3);path(g,[[x+9,y],[x+40,y-25],[x+88,y-25]],accent);
  }
}
export function pixelImage(g,image,frame=[145,384,710,518]) {
  const tiny=document.createElement('canvas');tiny.width=112;tiny.height=85;
  const t=tiny.getContext('2d');
  const scale=Math.min(tiny.width/image.width,tiny.height/image.height);
  const w=image.width*scale,h=image.height*scale;
  t.drawImage(image,(112-w)/2,(85-h)/2,w,h);
  const pixels=t.getImageData(0,0,112,85);
  const tones=['#213625','#516341','#8C9C60','#BDCB88'];
  for(let i=0;i<pixels.data.length;i+=4) {
    const v=(.3*pixels.data[i]+.55*pixels.data[i+1]+.15*pixels.data[i+2])/256;
    const tone=tones[Math.min(3,Math.floor(v*4))];
    for(let k=0;k<3;k++) pixels.data[i+k]=parseInt(tone.slice(1+2*k,3+2*k),16);
  }
  t.putImageData(pixels,0,0);
  g.save();g.imageSmoothingEnabled=false;
  photoWindow(g,tiny,...frame,{contain:true});
  g.restore();
}
function nativeArt(g,id,card,image,upload) {
  const {ink,accent,paper}=card;
  switch(id) {
    case 'oriental':
      photoWindow(g,image,350,91,441,1099);
      path(g,[[336,90],[336,1200],[797,1200]],accent,false,1.7);
      rect(g,841,918,48,52,accent);
      break;
    case 'industrial':
      rect(g,50,288,900,820,'#F6F7F2');
      photoWindow(g,image,58,295,535,795,{contain:true});
      photoWindow(g,image,611,295,326,390,{zoom:1.62,fx:.35,fy:.4});
      photoWindow(g,image,611,700,326,390,{zoom:2.1,fx:.66,fy:.77});
      for(const x of [50,600,949])path(g,[[x,272],[x,1128]],ink,false,2);
      for(const y of [273,1113])path(g,[[43,y],[957,y]],ink,false,2);
      for(let x=60;x<940;x+=24)path(g,[[x,1138],[x,1138+(x%48===12?18:8)]],accent);
      break;
    case 'digital':
      rect(g,77,311,846,662,ink);rect(g,87,321,826,642,'#556C4D');
      rect(g,112,348,776,587,'#B7C785');if (image) pixelImage(g,image);
      for(let y=349;y<933;y+=7)rect(g,112,y,776,1,'#1B2B1928');
      for(let x=78;x<282;x+=23)rect(g,x,1155,15,16,accent);
      break;
    case 'pop':
      oval(g,620,790,328,324,accent);
      photoWindow(g,image,155,540,706,645,{contain:true});
      path(g,[[43,584],[123,536],[93,597],[168,580],[90,663]],card.ink,false,15);
      for(let x=740;x<931;x+=27)for(let y=1060;y<1171;y+=26)oval(g,x,y,5,5,ink);
      break;
    case 'fashion':
    case 'cinema':
      photoWindow(g,image,0,0,1000,1333);
      rect(g,0,0,1000,400,gradient(g,0,400,[[0,'#090819B5'],[1,'#09081900']]));
      rect(g,0,690,1000,643,gradient(g,690,1333,[[0,'#0B101800'],[1,'#080910E8']]));
      if(id==='cinema')rect(g,0,1265,1000,68,'#080C11');
      break;
    case 'lifestyle':
      photoWindow(g,image,48,103,904,707,{fy:.56});
      path(g,[[53,1192],[946,1192]],accent,false,2);break;
    case 'geometry':
      g.save();g.beginPath();g.rect(0,517,1000,675);g.clip();
      for(let i=0;i<12;i++){
        const a=-Math.PI+i*Math.PI/12,b=a+Math.PI/12;
        g.beginPath();g.moveTo(365,1128);g.arc(365,1128,580,a,b);g.closePath();
        g.fillStyle=i%2 ? ink : accent;g.fill();
      }
      rect(g,0,1010,1000,48,paper);
      if(upload)photoWindow(g,image,696,660,255,318,{zoom:1.13});
      g.restore();break;
    case 'atlas':
      g.save();g.globalAlpha=.17;
      for(let x=50;x<950;x+=50)path(g,[[x,447],[x,1150]],ink);
      for(let y=448;y<1150;y+=50)path(g,[[50,y],[950,y]],ink);
      g.restore();contourField(g,ink,accent);
      if(upload)photoWindow(g,image,613,479,295,267);
      break;
    case 'optical':
      g.save();g.beginPath();g.rect(0,0,1000,820);g.clip();
      for(let i=-24;i<82;i++){
        g.beginPath();
        for(let y=0;y<=830;y+=5){
          const x=i*16+96*Math.sin(y/137+i*.071)+55*Math.sin(y/84-i*.049);
          if(y)g.lineTo(x,y);else g.moveTo(x,y);
        }
        g.strokeStyle=i%16===0 ? accent : ink;g.lineWidth=6.7;g.stroke();
      }
      if(upload)photoWindow(g,image,332,254,366,330);
      g.restore();break;
    case 'deco':
      for(const inset of [24,36]) {
        g.strokeStyle=accent;g.lineWidth=inset===24?4:1.5;
        g.strokeRect(inset,inset,1000-2*inset,1333-2*inset);
      }
      for(let i=0;i<23;i++) {
        const a=(-160+i*140/22)*Math.PI/180;
        path(g,[[500,790],[500+426*Math.cos(a),790+560*Math.sin(a)]],accent,false,i%2?2:5);
      }
      g.save();g.beginPath();g.ellipse(500,544,203,222,0,0,Math.PI*2);g.clip();
      rect(g,291,318,418,452,paper);g.filter='sepia(.8)';photoWindow(g,image,294,321,412,446,{contain:true});g.restore();
      for(const w of [310,250,190])path(g,[[500-w,1162+(310-w)*.14],[500+w,1162+(310-w)*.14]],accent);
      break;
    case 'clay':
      g.save();g.beginPath();g.roundRect(47,428,906,722,66);g.clip();
      photoWindow(g,image,47,428,906,722,{fy:.65});g.restore();
      break;
  }
}
export function drawDirection(canvas,id,card,image,upload,paintPaper=true) {
  const g=canvas.getContext('2d');
  g.save();g.scale(canvas.width/1000,canvas.height/1333);
  if (paintPaper) rect(g,0,0,1000,1333,card.paper);
  nativeArt(g,id,card,image,upload);
  g.restore();
}

export function drawSample(canvas,id,card,image,paintPaper=true) {
  const g=canvas.getContext('2d');
  g.save();g.scale(canvas.width/1000,canvas.height/1333);
  if (paintPaper) rect(g,0,0,1000,1333,card.paper);
  switch(id) {
    case 'brutal':
      rect(g,33,82,934,8,card.ink);
      photoWindow(g,image,35,684,930,479,{fy:.66});
      g.strokeStyle=card.ink;g.lineWidth=8;g.strokeRect(35,684,930,479);
      rect(g,0,1185,1000,148,card.accent);
      break;
    case 'type':
      photoWindow(g,image,0,954,1000,182,{fx:.82,fy:.89});
      break;
    case 'handmade':
      photoWindow(g,image,85,341,830,737,{contain:true});
      break;
    case 'collage':
      photoWindow(g,image,0,620,1000,515,{fy:.79});
      break;
    case 'tactile':
      photoWindow(g,image,0,0,1000,620,{fy:1});
      photoWindow(g,image,0,620,1000,713,{zoom:4,fx:.10,fy:.005});
      break;
    case 'retro':
      photoWindow(g,image,0,630,1000,491,{fy:.85});
      path(g,[[85,110],[915,110]],card.ink,false,3);
      path(g,[[85,120],[915,120]],card.ink,false,1);
      break;
    default:
      photoWindow(g,image,0,0,1000,1333);
  }
  g.restore();
}

export function frameDirection(canvas,source,frame,kind,card,draw,focus,paintPaper=true) {
  const g=canvas.getContext('2d');
  g.save();g.scale(canvas.width/1000,canvas.height/1333);
  if (paintPaper) rect(g,0,0,1000,1333,card.paper);
  const [x,y,w,h]=frame.map((v,i)=>v*(i%2 ? 1333 : 1000));
  const fx=focus==='left' ? .20 : focus==='right' ? .80 : .5;
  const fy=focus==='top' ? .20 : focus==='bottom' ? .80 : .5;
  const variant=((draw%3)+3)%3;
  if(kind==='catalog'){
    photoWindow(g,source,x,y,w,h*.69,{contain:true});
    for(let i=0;i<2;i++)photoWindow(g,source,x+i*w*.515,y+h*.72,w*.485,h*.28,{zoom:1.5+variant*.12,fx:i?.8:.2,fy:i?.6:.4});
    path(g,[[x-12,y],[x-12,y+h]],card.accent);
  }else{
    photoWindow(g,source,x,y,w,h,{zoom:kind==='detail'?1.3+variant*.22:1+variant*.09,fx,fy});
    path(g,[[x,y+h+4],[x+w,y+h+4]],card.accent,false,3);
  }
  g.restore();
}
