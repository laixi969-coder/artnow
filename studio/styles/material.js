import { editorialFrame, editorialLayout } from './editorial.js';
// Draw the art plate independently of the editable type. Coordinates use a 1000 × 1333 sheet.
export function makeCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  return canvas;
}
function randomFor(seed) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}
function rgb(hex) {
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
}
function polygon(ctx, points, color) {
  ctx.beginPath();
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}
function ellipse(ctx, x, y, rx, ry, color, width = 0, rotation = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rotation, 0, Math.PI * 2);
  if (width) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  } else {
    ctx.fillStyle = color;
    ctx.fill();
  }
}
function rule(ctx, x, y, x2, y2, color, width = 1) {
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x2, y2);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}
function sheetGrain(ctx, random, opacity) {
  const tile = makeCanvas(177, 181),
    t = tile.getContext('2d'),
    pixels = t.createImageData(tile.width, tile.height);
  for (let i = 0; i < pixels.data.length; i += 4) {
    const c = random() > 0.54 ? 255 : 20;
    pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = c;
    pixels.data[i + 3] = random() * opacity;
  }
  t.putImageData(pixels, 0, 0);
  ctx.fillStyle = ctx.createPattern(tile, 'repeat');
  ctx.fillRect(0, 0, 1000, 1333);
}
function fallbackObject() {
  const c = makeCanvas(550, 550),
    g = c.getContext('2d');
  for (let i = 0; i < 78; i++) {
    const k = i / 77;
    g.beginPath();
    g.ellipse(
      275 + Math.sin(k * 4) * 47,
      249 + k * 68,
      194 - k * 73,
      66 + k * 70,
      k * 2.55,
      0,
      Math.PI * 2,
    );
    g.strokeStyle = 'rgb(' + [79 + k * 141, 83 + k * 115, 110 + k * 84].map(Math.floor).join(',') + ')';
    g.lineWidth = 2.5;
    g.stroke();
  }
  return c;
}
function treated(source, mode, accent) {
  const longest = 850,
    scale = longest / Math.max(source.width, source.height);
  const c = makeCanvas(source.width * scale, source.height * scale),
    g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(source, 0, 0, c.width, c.height);
  const im = g.getImageData(0, 0, c.width, c.height),
    bytes = im.data,
    lum = new Float32Array(c.width * c.height);
  for (let i = 0; i < lum.length; i++) {
    const j = i * 4;
    lum[i] = (0.28 * bytes[j] + 0.57 * bytes[j + 1] + 0.15 * bytes[j + 2]) / 255;
  }
  const inks = {
    surreal: ['#403279', '#F7DAAF'],
    brutal: ['#111B30', '#E5ECDC'],
    editorial: ['#313D38', '#F3F1E9'],
    handmade: ['#78634D', '#F0E4C8'],
    collage: ['#173D53', '#C7D1C0'],
    retro: ['#214344', '#E8D7AA'],
    type: ['#3C3564', '#EEE6EF'],
  };
  const dark = rgb(accent || inks[mode][0]),
    light = rgb(inks[mode][1]);
  for (let y = 0; y < c.height; y++)
    for (let x = 0; x < c.width; x++) {
      const i = y * c.width + x,
        j = i * 4;
      if (!bytes[j + 3]) continue;
      const v = lum[i],
        edge =
          Math.abs(v - lum[y * c.width + Math.max(0, x - 2)]) +
          Math.abs(v - lum[Math.max(0, y - 2) * c.width + x]);
      let t = v;
      if (mode === 'surreal') t = Math.max(0, Math.min(1, (v - 0.15) * 1.33));
      if (mode === 'brutal') t = v > 0.59 ? 1 : v > 0.44 && (x + y) % 8 < 2 ? 0.84 : 0;
      if (mode === 'handmade')
        t = Math.max(
          0,
          Math.min(
            1,
            1.06 - edge * 4.7 - (1-v) * .18 - (Math.sin((x+y*.46)*.85) > .2 ? (1-v)*.41 : 0),
          ),
        );
      if (mode === 'collage') t = Math.max(0, Math.min(1, (v - 0.2) * 1.55 + Math.sin(y * 1.2) * 0.12));
      if (mode === 'retro') {
        const px = (x * 0.946 + y * 0.325) / 13,
          py = (y * 0.946 - x * 0.325) / 13;
        const radius = Math.hypot(px - Math.floor(px) - 0.5, py - Math.floor(py) - 0.5);
        t = Math.max(0, Math.min(1, (radius - (1 - v) * 0.83) * 9 + 0.55));
      }
      for (let k = 0; k < 3; k++) bytes[j + k] = dark[k] + (light[k] - dark[k]) * t;
    }
  g.putImageData(im, 0, 0);
  return c;
}
function torn(ctx, random, left, top, right, bottom, color, tilt = 0) {
  const points = [];
  for (let x = left; x <= right; x += 12) points.push([x, top + (x - left) * tilt + random() * 9]);
  points.push([right, top + (right - left) * tilt], [right, bottom + (right - left) * tilt]);
  for (let x = right; x >= left; x -= 10) points.push([x, bottom + (x - left) * tilt + random() * 13]);
  points.push([left, bottom], [left, top]);
  polygon(ctx, points, color);
}
// Find a light source in the visible crop. Favor smooth light regions over detailed edges.
export function diffusePhoto(canvas, focus = 'auto') {
  const w = canvas.width, h = canvas.height;
  const ctx = canvas.getContext('2d');
  const sharp = ctx.getImageData(0, 0, w, h), pixels = sharp.data;
  const small = makeCanvas(24, 24), sc = small.getContext('2d');
  sc.drawImage(canvas, 0, 0, 24, 24);
  const sample = sc.getImageData(0, 0, 24, 24).data;
  const lum = (data, i) => .2126*data[i] + .7152*data[i+1] + .0722*data[i+2];
  let best = -Infinity, lightX = .8, lightY = .2, lightIndex = 0;
  for (let y=1; y<23; y++) for (let x=1; x<23; x++) {
    const i=4*(24*y+x), value=lum(sample,i);
    if (sample[i+3]<180) continue;
    const variation=Math.abs(value-lum(sample,i-4))+Math.abs(value-lum(sample,i-96));
    const score=value-variation*.8;
    if (score>best) { best=score; lightX=(x+.5)/24; lightY=(y+.5)/24; lightIndex=i; }
  }
  if (!Number.isFinite(best)) return;
  const blur = makeCanvas(w,h), bc = blur.getContext('2d');
  bc.filter='blur('+Math.max(2,Math.min(w,h)*.035)+'px)';
  bc.drawImage(canvas,0,0);
  const soft=bc.getImageData(0,0,w,h).data, noise=randomFor(4729);
  const dx=lightX-.5, dy=lightY-.5, length=Math.hypot(dx,dy);
  const ux=length>.04?dx/length:.707, uy=length>.04?dy/length:-.707;
  // Use the unmodified source for all edge measurements, including already-visited neighbors.
  const output=ctx.createImageData(w,h);
  const focusX = {left:.25, center:.5, right:.75}[focus];
  for(let y=0;y<h;y++) for(let x=0;x<w;x++){
    const i=4*(y*w+x), v=lum(pixels,i);
    const edge=Math.max(Math.abs(v-lum(pixels,x?i-4:i)),Math.abs(v-lum(pixels,y?i-4*w:i)),
      Math.abs(v-lum(soft,i))*.65);
    const along=(x/w-.5)*ux+(y/h-.5)*uy;
    const t=Math.min(1,Math.max(0,(along+.08)/.62));
    const field=t*t*(3-2*t);
    const protection=1/(1+(edge/14)**2);
    const keep = focusX === undefined ? 1 : Math.min(1, ((x/w-focusX)/.28)**2 + ((y/h-.5)/.42)**2);
    const amount=field*protection*keep, transition=4*field*(1-field)*protection*keep;
    const grain=(noise()-.5)*62*transition;
    for(let c=0;c<3;c++){
      const haze=.62*soft[i+c]+.38*sample[lightIndex+c];
      output.data[i+c]=pixels[i+c]+amount*(haze-pixels[i+c])+grain;
    }
    output.data[i+3]=pixels[i+3];
  }
  ctx.putImageData(output,0,0);
}
function tactilePaper(g, random, paper) {
  g.save();
  g.beginPath();
  g.moveTo(-4,588);
  for(let x=0;x<=1008;x+=5) g.lineTo(x,580+12*Math.sin(x*.009)+random()*9);
  g.lineTo(1008,1248);
  for(let x=1008;x>=-4;x-=5) g.lineTo(x,1242+random()*9);
  g.closePath();
  g.shadowColor='rgba(35,26,15,.35)'; g.shadowBlur=5; g.shadowOffsetY=4;
  g.fillStyle=paper; g.fill();
  g.shadowColor='transparent'; g.clip();
  sheetGrain(g,random,28);
  // Raking light catches the ridges of laid paper and the edge of a folded corner.
  for(let y=585;y<1255;y+=5.8){
    rule(g,0,y,1000,y+1.5,'rgba(100,73,45,.11)',.9);
    rule(g,0,y+1,1000,y+2.5,'rgba(255,255,245,.35)',.8);
  }
  polygon(g,[[918,579],[1000,579],[1000,661]],'rgba(100,76,48,.18)');
  polygon(g,[[918,579],[1000,579],[991,651]],'rgba(255,253,235,.82)');
  for(let i=0;i<1700;i++){
    const x=random()*1000,y=580+random()*676;
    rule(g,x,y,x+1+random()*6,y+random()*2-1,'rgba(83,63,37,.19)',.8);
  }
  g.restore();
}
function notebook(g, crop, card, random) {
  g.fillStyle = card.paper;
  g.fillRect(0,0,1000,1333);
  sheetGrain(g,random,24);
  g.save();
  g.translate(495,717); g.rotate(-.031);
  g.shadowColor = 'rgba(48,34,21,.32)'; g.shadowBlur=6; g.shadowOffsetY=5;
  g.fillStyle='#f8f4e7'; g.fillRect(-405,-323,810,646);
  g.shadowColor='transparent';
  const sx=g.canvas.width/1000, sy=g.canvas.height/1333;
  const scale=Math.min(776*sx/crop.width,605*sy/crop.height);
  const w=crop.width*scale/sx,h=crop.height*scale/sy;
  g.drawImage(crop,-w/2,-h/2,w,h);
  g.fillStyle='rgba(187,159,102,.62)';
  g.rotate(.10); g.fillRect(-361,-318,133,37); g.fillRect(232,278,119,37);
  g.restore();
  g.strokeStyle=card.ink; g.lineWidth=1.6;
  g.beginPath(); g.moveTo(68,1090); g.quadraticCurveTo(45,1062,86,1025);
  g.lineTo(82,1041); g.moveTo(86,1025); g.lineTo(71,1031); g.stroke();
  for(let i=0;i<2;i++)rule(g,550,352+i*4,910-i*23,346+i*5,card.accent,1);
}
// Protect the uploaded image. All optical and print treatments use a separate plate.
export function preparePhoto(image, effect, focus) {
  if (effect !== 'diffusion') return image;
  const factor = Math.min(1, 1400 / Math.max(image.width, image.height));
  const canvas = makeCanvas(image.width * factor, image.height * factor);
  canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
  diffusePhoto(canvas, focus);
  return canvas;
}
export function makePlate(id, card, width, height, image, seed, accent, effect = 'none', focus = 'auto', draw = 0, cropFocus = 'center') {
  const sheet = makeCanvas(width, height),
    g = sheet.getContext('2d');
  const sx = width / 1000,
    sy = height / 1333,
    random = randomFor(seed);
  if (id === 'editorial' && image) {
    const frame = editorialFrame(editorialLayout(draw), sheet.width, sheet.height,
      image.width, image.height, cropFocus);
    g.drawImage(image, ...frame);
    if (effect === 'diffusion') diffusePhoto(sheet, focus);
    g.globalCompositeOperation = 'destination-over';
    g.fillStyle = card.paper;
    g.fillRect(0,0,sheet.width,sheet.height);
    g.globalCompositeOperation = 'source-over';
    return sheet;
  }
  g.scale(sx, sy);

  const shift = (random() - 0.5) * 50;
  const photo = preparePhoto(image || fallbackObject(), effect, focus);
  const obj = id === 'tactile' ? photo : treated(photo, id, accent);
  g.fillStyle = card.paper;
  g.fillRect(0, 0, 1000, 1333);
  function object(src, x, y, w, h, angle = 0) {
    if (!src) return;
    const scale = Math.min((w * sx) / src.width, (h * sy) / src.height);
    g.save();
    g.translate(x + w / 2, y + h / 2);
    g.scale(1 / sx, 1 / sy);
    g.rotate(angle);
    g.drawImage(
      src,
      (-src.width * scale) / 2,
      (-src.height * scale) / 2,
      src.width * scale,
      src.height * scale,
    );
    g.restore();
  }
  if (id === 'surreal') {
    const sea = 655;
    const sky = g.createRadialGradient(705, 240, 12, 620, 380, 820);
    sky.addColorStop(0, '#E1D7CB');
    sky.addColorStop(.36, '#968CA8');
    sky.addColorStop(1, card.paper);
    g.fillStyle = sky;
    g.fillRect(0, 0, 1000, sea);
    const water = g.createLinearGradient(0, sea, 0, 1180);
    water.addColorStop(0, '#847C99');
    water.addColorStop(.5, '#433D59');
    water.addColorStop(1, card.paper);
    g.fillStyle = water;
    g.fillRect(0, sea, 1000, 1333-sea);
    object(obj, 300, 95, 500, 465, -.16);
    // Read the reflection from the same lit object, inverted and progressively broken by ripples.
    const surface = makeCanvas(width, height);
    surface.getContext('2d').drawImage(sheet, 0, 0);
    for (let y=0; y<410; y+=4) {
      const sourceY = sea - 1 - y*1.32;
      const offset = Math.sin(y*.37)*(.8+y*.012);
      g.globalAlpha = .65*(1-y/410);
      g.drawImage(surface,0,sourceY*sy,width,3*sy,offset,sea+y,1000,3);
    }
    g.globalAlpha = 1;
    ellipse(g, 565, sea+4, 238, 5, 'rgba(245,240,251,.35)', 1);
    sheetGrain(g, random, 10);
  } else if (id === 'brutal') {
    g.fillStyle = '#121712';
    g.fillRect(32, 82, 936, 9);
    g.fillRect(32, 689, 936, 470);
    g.fillStyle = '#DDE1D1';
    g.fillRect(42, 699, 916, 451);
    g.save();
    g.beginPath();
    g.rect(43, 700, 914, 449);
    g.clip();
    for (let i = 0; i < 6; i++)
      polygon(
        g,
        [
          [35 + i * 61, 1138],
          [74 + i * 61, 1138],
          [4 + i * 61, 1238],
          [-35 + i * 61, 1238],
        ],
        '#151916',
      );
    object(obj, 319 + shift, 642, 640, 570, 0.2);
    g.restore();
    g.fillStyle = card.accent;
    g.fillRect(0, 1184, 1000, 149);
    rule(g, 0, 1184, 1000, 1184, '#11120F', 9);
  } else if (id === 'handmade') {
    notebook(g, obj, card, random);
    // An enlarged drawing and a smaller rotated study share the same graphite treatment.
    object(obj, 95, 886, 160, 146, .26);
  } else if (id === 'collage') {
    torn(g, random, -30, 660, 797, 1006, accent || '#8E342F', -0.085);
    torn(g, random, 233, 616, 1040, 1094, '#284B60', -0.14);
    g.save();
    g.translate(125, 785);
    g.rotate(-0.13);
    g.fillStyle = '#D1BD9A';
    g.fillRect(0, 0, 378, 253);
    for (let x = 0; x < 378; x += 19) rule(g, x, 0, x, 253, 'rgba(87,86,68,.4)', 1);
    for (let y = 0; y < 253; y += 19) rule(g, 0, y, 378, y, 'rgba(87,86,68,.4)', 1);
    g.restore();
    g.save();
    g.shadowColor = '#E5D3AB';
    g.shadowBlur = 1.2;
    g.shadowOffsetX = -4;
    g.shadowOffsetY = 3;
    // A separate contact print and a torn swatch keep a documentary relationship to the source.
    g.save();
    g.translate(86,716);
    g.rotate(-.14);
    g.fillStyle = '#282B29';
    g.fillRect(0,0,348,264);
    for(let x=12; x<330; x+=34) {
      g.fillStyle = '#DAD3BD';
      g.fillRect(x,7,17,8);
      g.fillRect(x,246,17,8);
    }
    g.beginPath(); g.rect(10,23,328,213); g.clip();
    g.filter = 'grayscale(1)';
    object(photo,-34,-60,410,350,-.25);
    g.restore();
    object(obj, 340 + shift, 614, 545, 473, 0.16);
    g.restore();
    g.save();
    g.translate(704, 616);
    g.rotate(0.18);
    g.fillStyle = 'rgba(204,179,128,.83)';
    g.fillRect(0, 0, 151, 39);
    for (let j = 4; j < 37; j += 6) rule(g, 0, j, 150, j, 'rgba(119,101,72,.21)', 1);
    g.restore();
    sheetGrain(g, random, 24);
  } else if (id === 'tactile') {
    // Raking illumination across a close crop; the caption sits on a separate raised sheet.
    g.save();
    g.beginPath();
    g.rect(0,0,1000,690);
    g.clip();
    const scale = Math.max(width / photo.width, height*.66 / photo.height) * 1.30;
    const dw = photo.width*scale/sx, dh = photo.height*scale/sy;
    g.drawImage(photo,(1000-dw)/2,(690-dh)*.46,dw,dh);
    const light = g.createLinearGradient(0,0,920,440);
    light.addColorStop(0,'rgba(255,231,183,.20)');
    light.addColorStop(.45,'rgba(130,90,50,0)');
    light.addColorStop(1,'rgba(33,22,14,.30)');
    g.fillStyle=light; g.fillRect(0,0,1000,690);
    g.restore();
    torn(g,random,-15,570,1020,1271,'#80664B');
    for(let x=0;x<1000;x+=11) {
      const y=566+8*Math.sin(x*.009);
      ellipse(g,x,y+10,4,10,'#40392C');
      rule(g,x-3,y+2,x+2,y+13,'#C9AD86',2);
    }
    tactilePaper(g,random,card.paper);
  } else if (id === 'type') {
    // A narrow specimen strip beneath the dominant letterforms.
    g.save();
    g.beginPath(); g.rect(0,982,1000,147); g.clip();
    object(obj,-110,768,1220,610,-.12);
    g.restore();
    g.fillStyle = accent || '#C6EF55';
    g.fillRect(0, 729, 1000, 25);
    for (let i = 0; i < 14; i++) {
      g.beginPath();
      g.moveTo(-30, 1052 + i * 2.2);
      g.bezierCurveTo(260, 980 - i * 4, 551, 1165 - i * 2, 1012, 892 + i * 2);
      g.strokeStyle = i % 5 === 0 ? '#75729C' : '#8D89AC';
      g.lineWidth = 1.2;
      g.stroke();
    }
  } else if (id === 'retro') {
    sheetGrain(g, random, 33);
    rule(g, 85, 125, 915, 125, card.ink, 3.6);
    rule(g, 85, 131, 915, 131, card.ink, 1.2);
    ellipse(g, 500, 850, 265, 225, accent || card.accent, 7);
    ellipse(g, 500, 850, 251, 211, card.ink, 1.8);
    g.save();
    g.translate(6, 4);
    const overprint = makeCanvas(obj.width,obj.height);
    const oc = overprint.getContext('2d');
    oc.drawImage(obj,0,0);
    oc.globalCompositeOperation = 'source-in';
    oc.fillStyle = accent || card.accent;
    oc.fillRect(0,0,obj.width,obj.height);
    object(overprint, 276 + shift / 3, 644, 462, 415, -0.04);
    g.restore();
    object(obj, 270 + shift / 3, 640, 462, 415, -0.04);
    for (const x of [122, 878]) {
      rule(g, x - 10, 843, x + 10, 843, card.ink, 1.4);
      rule(g, x, 833, x, 853, card.ink, 1.4);
    }
    rule(g, 86, 1112, 914, 1112, card.ink, 2.4);
  }
  return sheet;
}
