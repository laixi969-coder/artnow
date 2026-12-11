import { artwork, bounds, download, loadImage, raster, readData } from './artwork.js';

async function localRequest(path, payload) {
  let response;
  try {
    response = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
  } catch {
    throw new Error('本地服务未响应，请确认工作台仍在运行。');
  }
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.error || '这次本地操作未完成，请重试。');
  }
  return response;
}

export async function recognizeImage(src) {
  const dataUrl = src instanceof Blob ? await readData(src) : src;
  if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/')) {
    throw new Error('请选择一张本地图片进行文字识别。');
  }
  return (await localRequest('/api/ocr', { dataUrl })).json();
}

function fileStem(name) {
  return String(name || '排版作品').replace(/[\\/:*?"<>|\u0000-\u001f]/g, '-').trim().slice(0, 90) || '排版作品';
}

function layerName(element, index) {
  const label = element.name || element.text?.split(/\r?\n/)[0] || ({
    background: '底图', 'reading-panel': '文字底色', paper: '纸面'
  })[element.role] || ({ image: '图片', shape: '图形', pathText: '路径文字', text: '文字' })[element.type];
  return String(label || ('图层 ' + (index + 1))).trim().slice(0, 180);
}

// Include actual ink overshoots, overflowing text, strokes and rotated picture frames.
// getBBox uses the browser's current fonts and shaping, just like the canvas preview.
function pixelCrop(stage, markup, element, doc, scale) {
  const svg = new DOMParser().parseFromString(markup, 'image/svg+xml').documentElement;
  svg.style.width = doc.width + 'px';
  svg.style.height = doc.height + 'px';
  stage.append(svg);
  let box;
  try {
    const group = [...svg.children].find(node => node.localName === 'g');
    if (group) {
      const local = group.getBBox();
      const matrix = svg.getScreenCTM().inverse().multiply(group.getScreenCTM());
      const corners = [
        [local.x, local.y], [local.x + local.width, local.y],
        [local.x, local.y + local.height], [local.x + local.width, local.y + local.height]
      ].map(([x,y]) => new DOMPoint(x,y).matrixTransform(matrix));
      const xs = corners.map(point => point.x);
      const ys = corners.map(point => point.y);
      box = { x: Math.min(...xs), y: Math.min(...ys),
        w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
    }
  } catch {
    // Detached or non-rendering SVG hosts can still use the object's geometric box.
  } finally {
    svg.remove();
  }
  box ||= bounds([element]);
  const padding = Math.ceil((element.strokeWidth || 0) / 2) + 2;
  const left = Math.max(0, Math.floor((box.x - padding) * scale));
  const top = Math.max(0, Math.floor((box.y - padding) * scale));
  const right = Math.min(Math.round(doc.width * scale), Math.ceil((box.x + box.w + padding) * scale));
  const bottom = Math.min(Math.round(doc.height * scale), Math.ceil((box.y + box.h + padding) * scale));
  if (right <= left || bottom <= top) return { x: 0, y: 0, w: 1, h: 1 };
  return { x: left, y: top, w: right - left, h: bottom - top };
}

async function eachLayer(doc, scale, includeHidden, visit) {
  const owner = document.createElement('div');
  owner.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;overflow:hidden;visibility:hidden;pointer-events:none';
  document.body.append(owner);
  const stage = owner.attachShadow({ mode: 'closed' });
  try {
    for (const [index, element] of doc.elements.entries()) {
      if (!includeHidden && element.hidden) continue;
      const single = { ...doc, elements: [{ ...element, hidden: false }] };
      const options = { transparent: true };
      const crop = pixelCrop(stage, artwork(single, options), element, doc, scale);
      const view = { x: crop.x/scale, y: crop.y/scale, w: crop.w/scale, h: crop.h/scale };
      const dataUrl = await raster(artwork(single, { ...options, view }), crop.w, crop.h);
      await visit(element, index, crop, dataUrl);
    }
  } finally {
    owner.remove();
  }
}

async function psdPayload(doc, svg) {
  const {width, height} = doc;
  const layers = [{
    name: '纸张底色', x: 0, y: 0,
    dataUrl: await raster(artwork(doc, { only: new Set() }), width, height)
  }];
  await eachLayer(doc, 1, true, (element, index, crop, dataUrl) => {
    layers.push({ name: layerName(element, index), x: crop.x, y: crop.y,
      visible: !element.hidden, dataUrl });
  });
  return { width, height, layers, composite: await raster(svg, width, height) };
}

const motionNames = {
  float:'轻轻浮动', drift:'左右轻移', breathe:'缓缓呼吸', sway:'微微摇摆',
  ripple:'错落起伏', wander:'悠悠游走', reveal:'依次浮现', orbit:'符号旋转'
};
const motionRate = 24;
const motionFrames = motionRate * 4;
const unitInterval = value => Math.min(1, Math.max(0, value));

async function motionDrawing(doc, mode) {
  const scale = Math.min(1, 1440 / Math.max(doc.width, doc.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(doc.width * scale));
  canvas.height = Math.max(1, Math.round(doc.height * scale));
  const ctx = canvas.getContext('2d', { alpha: false });
  const sprites = [], groups = new Map();
  await eachLayer(doc, scale, false, async (element, index, crop, dataUrl) => {
    const sprite = { image: await loadImage(dataUrl), ...crop };
    sprites.push(sprite);
    if (['paper','background'].includes(element.role)) return;
    if (mode === 'orbit' && !(element.role === 'decoration' || element.role === 'symbol' ||
        (element.type === 'shape' && !['line','plate'].includes(element.shape)))) return;
    // Rotation of symbols uses each symbol's centre. Other motions keep grouped text together.
    const id = mode !== 'orbit' && element.group != null ? 'group-' + element.group : 'layer-' + index;
    if (!groups.has(id)) groups.set(id, { index: groups.size, left:Infinity, top:Infinity, right:-Infinity, bottom:-Infinity });
    const group = groups.get(id);
    group.left = Math.min(group.left, crop.x);
    group.top = Math.min(group.top, crop.y);
    group.right = Math.max(group.right, crop.x + crop.w);
    group.bottom = Math.max(group.bottom, crop.y + crop.h);
    sprite.group = group;
  });
  if (!groups.size) throw new Error(mode === 'orbit' ? '请添加一个可见符号或图形，再导出旋转动效。' : '请先添加一个可见的文字、图片或图形前景图层。');
  const amplitude = Math.max(2.5, Math.min(canvas.width, canvas.height) * .012);
  for (const group of groups.values()) {
    group.cx = (group.left + group.right) / 2;
    group.cy = (group.top + group.bottom) / 2;
    group.dx = Math.max(0, Math.min(amplitude, group.left, canvas.width - group.right));
    group.dy = Math.max(0, Math.min(amplitude, group.top, canvas.height - group.bottom));
    group.tilt = Math.min(.028, group.dx / Math.max(1,(group.bottom-group.top)/2),
      group.dy / Math.max(1,(group.right-group.left)/2));
  }
  function draw(frame) {
    const t = frame / motionFrames, angle = t * 2 * Math.PI;
    ctx.fillStyle = doc.paper || '#f6f4ec';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    for (const sprite of sprites) {
      const g = sprite.group;
      if (!g) { ctx.drawImage(sprite.image, sprite.x, sprite.y); continue; }
      let x = 0, y = 0, rotation = 0, zoom = 1, opacity = 1;
      const phase = g.index * .55;
      switch (mode) {
        case 'float': y = g.dy * Math.sin(angle + phase); break;
        case 'drift': x = g.dx * Math.sin(angle + phase); break;
        case 'breathe': zoom = 1 - .032 * (1 - Math.cos(angle))/2; break;
        case 'sway': rotation = g.tilt * Math.sin(angle + phase); break;
        case 'ripple':
          y = g.dy * Math.sin(angle + phase * 1.7);
          x = g.dx * .35 * Math.sin(angle + phase * 1.7);
          opacity = .97 + .03 * Math.cos(angle + phase * 1.7);
          break;
        case 'wander':
          x = g.dx * Math.sin(angle + phase) * .8;
          y = g.dy * Math.cos(angle + phase) * .8;
          break;
        case 'reveal': {
          const delay = g.index / Math.max(1, groups.size-1) * .32;
          const entered = unitInterval((t-delay)/.18);
          opacity = entered * unitInterval((1-t)/.11);
          y = g.dy * (1-entered);
          break;
        }
        case 'orbit': rotation = angle; break;
      }
      ctx.save();
      ctx.globalAlpha = opacity;
      ctx.translate(g.cx+x, g.cy+y);
      ctx.rotate(rotation);
      ctx.scale(zoom, zoom);
      ctx.drawImage(sprite.image, sprite.x-g.cx, sprite.y-g.cy);
      ctx.restore();
    }
  }
  return { canvas, draw };
}

// IVF preserves the exact timestamps from the offline VP8 encoder. FFmpeg on localhost
// converts this short intermediate into a broadly playable H.264 MP4.
function ivfMovie(width, height, chunks) {
  const header = new Uint8Array(32), view = new DataView(header.buffer);
  header.set([68,75,73,70], 0); // DKIF
  view.setUint16(6,32,true);
  header.set([86,80,56,48], 8); // VP80
  view.setUint16(12,width,true);
  view.setUint16(14,height,true);
  view.setUint32(16,motionRate,true);
  view.setUint32(20,1,true);
  view.setUint32(24,chunks.length,true);
  const parts = [header];
  chunks.sort((a,b) => a.timestamp-b.timestamp).forEach((chunk, index) => {
    const data = new Uint8Array(chunk.byteLength), frameHeader = new Uint8Array(12);
    const frameView = new DataView(frameHeader.buffer);
    frameView.setUint32(0,data.byteLength,true);
    frameView.setUint32(4,index,true);
    chunk.copyTo(data);
    parts.push(frameHeader, data);
  });
  return new Blob(parts, { type:'video/x-ivf' });
}

async function exportMotion(doc, requested, stem) {
  const mode = ({swing:'sway', stagger:'reveal'})[requested] || requested;
  if (!Object.hasOwn(motionNames, mode)) throw new Error('请选择已列出的动效。');
  const { canvas, draw } = await motionDrawing(doc, mode);
  const { width, height } = canvas;
  const config = { codec:'vp8', width, height, framerate:motionRate, latencyMode:'quality',
    bitrate:Math.max(2_000_000, width*height*6) };
  if (!globalThis.VideoEncoder || !(await VideoEncoder.isConfigSupported(config)).supported) {
    throw new Error('此浏览器缺少本地 VP8 帧编码，请在支持 WebCodecs 的 Chrome 中打开工作台。');
  }
  const chunks = [];
  let failure;
  const encoder = new VideoEncoder({ output:chunk=>chunks.push(chunk), error:error=>{failure=error;} });
  try {
    encoder.configure(config);
    for (let i=0; i<motionFrames; i++) {
      draw(i);
      const timestamp = Math.round(i * 1e6 / motionRate);
      const frame = new VideoFrame(canvas, { timestamp, duration: Math.round((i+1) * 1e6 / motionRate)-timestamp });
      try { encoder.encode(frame, { keyFrame:i===0 }); } finally { frame.close(); }
      if (encoder.encodeQueueSize > 8) await encoder.flush();
    }
    await encoder.flush();
    if (failure || chunks.length !== motionFrames) throw new Error();
  } catch {
    throw new Error('本机浏览器未能编码完整的四秒动画，请缩小画布并重试。');
  } finally {
    if (encoder.state !== 'closed') encoder.close();
  }
  const frames = await readData(ivfMovie(width, height, chunks));
  const response = await localRequest('/api/export/motion', { width, height, frames });
  const filename = stem + '-' + motionNames[mode] + '.mp4';
  download(await response.blob(), filename, 'video/mp4');
  return { filename, mode:'motion', motion:mode };
}

export async function exportPoster(doc, kind, options = {}) {
  const stem = fileStem(doc.name);
  if (kind === 'json') {
    const filename = stem + '.json';
    download(JSON.stringify(doc, null, 2), filename, 'application/json');
    return { filename, mode: 'project' };
  }
  if (![doc.width, doc.height].every(n => Number.isInteger(n) && n > 0) || !Array.isArray(doc.elements)) {
    throw new Error('当前作品缺少可导出的画布或图层。');
  }
  const scale = kind === 'png' ? Math.min(Number(options.scale) === 2 ? 2 : 1, 4096 / Math.max(doc.width, doc.height)) : 1;
  const width = Math.max(1, Math.round(doc.width * scale));
  const height = Math.max(1, Math.round(doc.height * scale));
  if (!['svg', 'outline', 'motion'].includes(kind) && width * height > 32000000) {
    throw new Error('输出超过 3,200 万像素，请缩小画幅。');
  }
  await document.fonts.ready;
  if (kind === 'motion') return exportMotion(doc, options.motion || 'float', stem);
  const svg = artwork(doc);
  if (kind === 'svg' || kind === 'png') {
    const filename = stem + '.' + kind;
    const data = kind === 'svg' ? svg : await raster(svg, width, height);
    download(data, filename, kind === 'svg' ? 'image/svg+xml' : 'image/png');
    return { filename, mode: kind === 'svg' ? 'editable-svg' : 'raster' };
  }

  let path, payload, filename;
  if (kind === 'outline' || kind === 'pdf') {
    path = kind === 'outline' ? '/api/export/svg' : '/api/export/pdf';
    filename = stem + (kind === 'outline' ? '-转曲.svg' : '.pdf');
    payload = { svg, width: doc.width, height: doc.height };
    if (kind === 'pdf') payload.png = await raster(svg, width, height);
  } else if (kind === 'psd') {
    path = '/api/export/psd';
    filename = stem + '.psd';
    payload = await psdPayload(doc, svg);
  } else if (kind === 'mp4' || kind === 'live') {
    if (typeof options.video !== 'string' || !options.video.startsWith('data:video/')) {
      throw new Error('请先添加本地视频底图，再导出动态作品。');
    }
    const foreground = doc.elements.filter(element => !['paper','background'].includes(element.role));
    const overlay = artwork({ ...doc, elements: foreground }, { transparent: true });
    path = kind === 'live' ? '/api/export/live' : '/api/export/video';
    filename = stem + (kind === 'live' ? '-Live.zip' : '.mp4');
    payload = { video: options.video, overlay: await raster(overlay, width, height),
      width, height, duration: 3 };
  } else {
    throw new Error('工作台未提供这种导出格式。');
  }

  const response = await localRequest(path, payload);
  const file = await response.blob();
  download(file, filename, file.type);
  return { filename, mode: response.headers.get('X-Export-Mode'),
    verifiedBy: response.headers.get('X-Live-Photo-Verified') };
}
