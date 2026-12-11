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
    retro: ['#253E44', '#E6C993'],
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
            0.4 + v * 0.57 - edge * 2.5 - (Math.sin((x + y * 0.46) * 1.35) > 0.48 ? (1 - v) * 0.24 : 0),
          ),
        );
      if (mode === 'collage') t = Math.max(0, Math.min(1, (v - 0.2) * 1.55 + Math.sin(y * 1.2) * 0.12));
      if (mode === 'retro') {
        const px = (x * 0.946 + y * 0.325) / 8,
          py = (y * 0.946 - x * 0.325) / 8;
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
// Crop once in source coordinates so landscape and portrait plates keep the photo's proportions.
function fullPhoto(g, source, id, card, width, height, accent, random) {
  const scale = Math.max(width / source.width, height / source.height);
  const sw = width / scale, sh = height / scale;
  const sx = (source.width - sw) / 2, sy = (source.height - sh) / 2;
  function draw(offset = 0) {
    g.drawImage(source, sx, sy, sw, sh, offset, 0, 1000, 1333);
  }
  draw();
  if (id === 'surreal') {
    // Diffuse the photo's own light in two local areas, keeping the center in focus.
    const bloom = makeCanvas(width, height), b = bloom.getContext('2d');
    const blur = Math.max(2, Math.min(width, height) * .035);
    b.filter = 'blur(' + blur + 'px)';
    b.drawImage(source, sx, sy, sw, sh, 0, 0, width, height);
    b.filter = 'none';
    const mask = makeCanvas(width, height), m = mask.getContext('2d');
    for (const [x, y, size] of [[.76, .24, .58], [.13, .76, .46]]) {
      const glow = m.createRadialGradient(width*x, height*y, 0, width*x, height*y, Math.min(width,height)*size);
      glow.addColorStop(0, 'rgba(255,255,255,.94)');
      glow.addColorStop(1, 'rgba(255,255,255,0)');
      m.fillStyle = glow;
      m.fillRect(0, 0, width, height);
    }
    b.globalCompositeOperation = 'destination-in';
    b.drawImage(mask, 0, 0);
    g.save();
    g.globalCompositeOperation = 'source-atop';
    g.drawImage(bloom, 0, 0, 1000, 1333);
    g.restore();
  }
  if (id === 'collage' || id === 'type') {
    g.save();
    g.beginPath();
    if (id === 'collage') {
      g.moveTo(520, 0);
      g.lineTo(1000, 0);
      g.lineTo(1000, 1333);
      for (let y = 1333; y >= 0; y -= 12) g.lineTo(520 - y * .17 + random() * 12, y);
      g.closePath();
    } else {
      g.rect(0, 745, 1000, 78);
    }
    g.clip();
    draw(id === 'collage' ? -65 : 48);
    g.restore();
  }
  if (id === 'brutal') {
    rule(g, 32, 84, 968, 84, card.ink, 8);
    g.fillStyle = accent || card.accent;
    g.fillRect(0, 1184, 1000, 149);
  }
  if (id === 'retro') {
    const dots = makeCanvas(6, 6), d = dots.getContext('2d');
    ellipse(d, 3, 3, 1.1, 1.1, 'rgba(0,0,0,.28)');
    g.fillStyle = g.createPattern(dots, 'repeat');
    g.fillRect(0, 0, 1000, 1333);
  }
  if (id === 'retro' || id === 'handmade' || id === 'collage')
    sheetGrain(g, random, id === 'handmade' ? 22 : 10);
}
export function makePlate(id, card, width, height, image, seed, accent) {
  const sheet = makeCanvas(width, height),
    g = sheet.getContext('2d');
  const sx = width / 1000,
    sy = height / 1333,
    random = randomFor(seed);
  g.scale(sx, sy);

  const shift = (random() - 0.5) * 50;
  if (image) {
    fullPhoto(g, image, id, card, width, height, accent, random);
    return sheet;
  }
  const obj = ['editorial', 'type'].includes(id) ? null : treated(fallbackObject(), id, accent);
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
    const halo = g.createRadialGradient(588, 392, 8, 585, 392, 560);
    halo.addColorStop(0, '#77729A');
    halo.addColorStop(0.53, '#433957');
    halo.addColorStop(1, 'rgba(67,57,87,0)');
    g.fillStyle = halo;
    g.fillRect(0, 0, 1000, 1333);
    ellipse(g, 500, 704, 320, 22, 'rgba(145,143,211,.2)');
    ellipse(g, 495, 705, 235, 11, accent || '#A097BE', 1.6);
    object(obj, 230 + shift, 137, 580, 532, -0.21 + shift / 500);
    g.save();
    g.beginPath();
    g.rect(0, 405, 1000, 30);
    g.clip();
    g.fillStyle = '#554B6C';
    g.fillRect(249, 405, 517, 30);
    object(obj, 280 + shift, 137, 580, 532, -0.21 + shift / 500);
    g.restore();
    ellipse(g, 570, 426, 360, 79, 'rgba(230,218,251,.7)', 2, -0.36);
    sheetGrain(g, random, 15);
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
    sheetGrain(g, random, 35);
    for (let i = 0; i < 170; i++) {
      const x = random() * 1000,
        y = random() * 1333;
      rule(g, x, y, x + 1 + random() * 4, y + random() * 2, 'rgba(101,72,49,.18)', 0.8);
    }
    for (let k = 0; k < 7; k++) {
      g.beginPath();
      g.moveTo(80, 1023 + k * 6);
      g.bezierCurveTo(225, 1002 + k * 7, 249, 918 + k * 4, 409, 931 + k * 5);
      g.strokeStyle = k % 2 ? 'rgba(106,95,73,.33)' : 'rgba(125,79,54,.27)';
      g.lineWidth = 0.95;
      g.stroke();
    }
    object(obj, 273 + shift, 574, 603, 539, -0.16 + shift / 450);
    g.beginPath();
    g.moveTo(688, 1084);
    g.quadraticCurveTo(769, 1119, 856, 1075);
    g.strokeStyle = accent || '#9F5442';
    g.lineWidth = 2;
    g.stroke();
    rule(g, 102, 1123, 218, 1120, '#705B48', 1.7);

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
    object(obj, 242 + shift, 560, 650, 541, 0.16);
    g.restore();
    g.save();
    g.translate(704, 616);
    g.rotate(0.18);
    g.fillStyle = 'rgba(204,179,128,.83)';
    g.fillRect(0, 0, 151, 39);
    for (let j = 4; j < 37; j += 6) rule(g, 0, j, 150, j, 'rgba(119,101,72,.21)', 1);
    g.restore();
    sheetGrain(g, random, 24);
  } else if (id === 'type') {
    g.fillStyle = accent || '#C6EF55';
    g.fillRect(0, 729, 1000, 25);
    for (let i = 0; i < 40; i++) {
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
    ellipse(g, 500, 850, 265, 225, accent || '#B55D3A');
    g.save();
    g.globalCompositeOperation = 'destination-out';
    ellipse(g, 500, 850, 247, 207, '#000000');
    g.restore();
    g.save();
    g.translate(6, 4);
    g.globalAlpha = 0.31;
    object(obj, 276 + shift / 3, 644, 462, 415, -0.04);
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
