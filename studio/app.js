import { composeStyle, prepareStyleImage, stylePlate, freePhoto } from './styles/compose.js';
import { cards } from './styles/cards.js';
import { diagnosticSummary } from './diagnostics.js';
import { referenceMedia } from './reference-media.js';
import {
  artwork,
  bounds,
  clamp,
  copy,
  download,
  FONTS,
  html,
  isLocalImage,
  number,
  raster,
  readData,
  samplePhoto,
  uid,
} from './artwork.js';
import { inkOnPaper, photoReader } from './engine/photo.js';
import { generateLayout } from './engine/layout.js';
import { bindGestures } from './gestures.js';
import { SAMPLE_FIELDS, parseCopy, referenceLayout } from './content.js';
import { exportPoster, recognizeImage } from './media.js';
import {
  blankDoc,
  draftIO,
  emptyFields,
  pack,
  replaceSnapshot,
  request,
  snapshot,
  unpack,
} from './state.js';
import {
  button,
  fieldKeys,
  fieldNames,
  formats,
  icons,
  input,
  modes,
  syncPanel,
  typeName,
} from './ui.js';
import { layoutPanel, leftPanel, propsPanel } from './panels.js';

const $ = (q) => document.querySelector(q);
const stage = $('#stage'),
  board = $('#artboard'),
  dialog = $('#dialog');
let doc = blankDoc(),
  deck = [],
  index = 0,
  undo = [],
  redo = [],
  revision = 0,
  toastTimer,
  draftWarning = false;
const s = {
  left: 'candidates',
  right: 'layout',
  selection: [],
  tool: 'select',
  guides: false,
  compare: false,
  expanded: false,
  zoom: 1,
  scale: 1,
  dirty: false,
};
let wizard = null,
  exportScale = 1,
  motionStyle = 'float',
  editingId = null,
  choice = null,
  pickLine = false,
  diagnostics = null,
  diagnosticMode = null;
const current = () => doc.elements.filter((e) => s.selection.includes(e.id));
const editable = () => current().filter((e) => !e.locked);
const message = (txt) => {
  const toast = $('#toast');
  toast.textContent = txt;
  toast.classList.add('open');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('open'), 3300);
};
const dialogStatus = (txt) => {
  const el = $('#dialog-status');
  if (el) el.textContent = txt;
  else message(txt);
};
function modal(title, body) {
  $('#dialog-title').textContent = title;
  $('#dialog-body').innerHTML = body;
  icons(dialog);
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
}
function close() {
  if (dialog.open) dialog.close();
}
function file(accept, handler) {
  const el = $('#file-pick');
  el.accept = accept;
  el.value = '';
  el.onchange = () => {
    const picked = el.files[0];
    if (picked)
      Promise.resolve()
        .then(() => handler(picked))
        .catch(failure);
  };
  el.click();
}
function failure(error) {
  const msg = error?.message || String(error);
  if (dialog.open) dialogStatus(msg);
  else message(msg);
}
const safeText = (v = '') =>
  String(v)
    .replace(/[^\p{L}\p{N} _.-]/gu, '')
    .trim()
    .slice(0, 100) || '海报';
const refresh = () => {
  deck[index] = snapshot(doc);
};
const checkpoint = () => ({
  doc: snapshot(doc),
  name: doc.name,
  deck: deck.slice(),
  index,
  selection: s.selection.slice(),
});
function begin() {
  undo.push(checkpoint());
  if (undo.length > 30) undo.shift();
  redo = [];
}
const journalKey = 'artnow-studio-small-draft';
let lastDraftTime = 0;
function persistSoon() {
  const now = (lastDraftTime = Math.max(Date.now(), lastDraftTime + 1));
  const value = { ...pack(doc, deck, index), draftTime: now, draftDirty: s.dirty };
  try {
    if (!value.media.length && doc.elements.length < 400 && deck.length < 50) {
      const text = JSON.stringify(value);
      if (text.length < 900000) localStorage.setItem(journalKey, text);
    }
  } catch {
    /* IndexedDB below also accepts media-heavy documents. */
  }
  draftIO('put', value)
    .then(() => {
      try {
        const last = localStorage.getItem(journalKey);
        if (last && JSON.parse(last).draftTime <= now) localStorage.removeItem(journalKey);
      } catch {}
    })
    .catch(() => {
      if (!draftWarning) {
        draftWarning = true;
        message('浏览器草稿存储不可用，可使用「保存」保存在本机。');
      }
    });
}
function changed(preserveInputs = false) {
  refresh();
  revision++;
  s.dirty = true;
  persistSoon();
  render(preserveInputs);
}
function edit(fn, preserveInputs = false) {
  begin();
  fn();
  changed(preserveInputs);
}
function restore(entry) {
  replaceSnapshot(doc, copy(entry.doc));
  doc.name = entry.name;
  deck = entry.deck.slice();
  index = entry.index;
  s.selection = entry.selection.filter((id) => doc.elements.some((e) => e.id === id));
  changed();
}
function travel(direction) {
  const from = direction === 'undo' ? undo : redo,
    to = direction === 'undo' ? redo : undo;
  if (!from.length) return;
  to.push(checkpoint());
  restore(from.pop());
}
function reset(next, initialDeck = null, active = 0, dirty = true) {
  diagnosticMode = null;
  doc = next;
  deck = initialDeck?.length ? initialDeck : [snapshot(doc)];
  index = active;
  undo = [];
  redo = [];
  Object.assign(s, {
    selection: [],
    tool: 'select',
    guides: false,
    compare: false,
    right: 'layout',
    left: 'candidates',
    zoom: 1,
    onlyFavorites: false,
    dirty,
  });
  revision++;
  refresh();
  persistSoon();
  render();
  loadFonts();
}
function loadFonts() {
  const id = doc.id;
  Promise.all(
    (doc.fonts || [])
      .filter((f) => f.name && typeof f.src === 'string' && /^data:[^,]+;base64,/.test(f.src))
      .map(async (f) => {
        try {
          if ([...document.fonts].some((x) => x.family === f.name)) return;
          const face = await new FontFace(f.name, 'url(' + f.src + ')').load();
          document.fonts.add(face);
        } catch {
          /* The editor will retain the font name so another machine can supply it. */
        }
      })
  ).then(() => {
    if (doc.id === id) paint();
  });
}
function showDirty() {
  const d = $('#save-dot');
  d.classList.toggle('dirty', s.dirty);
  d.title = s.dirty ? '草稿有改动' : '当前版本已保存';
}
function selection(ids, open = true) {
  s.selection = [...new Set(ids || [])].filter((id) => doc.elements.some((e) => e.id === id));
  if (pickLine && s.selection.length) {
    const t = current().find((e) => e.type === 'text');
    if (t) {
      pickLine = false;
      edit(() => {
        doc.spacing = clamp(Math.round(t.fontSize * (t.lineHeight || 1)), 4, 400);
        s.right = 'layout';
      });
      return;
    }
  }
  if (open && s.selection.length) s.right = 'props';
  render();
}
function tool(name) {
  s.tool = name;
  s.compare = false;
  paint();
  toolsBar();
  if (name === 'zone') message('拖出矩形，标记需要留空的区域');
  if (name === 'path') message('按住并拖动，画出文字基线');
}
function editText(id) {
  const e = doc.elements.find((e) => e.id === id);
  if (!e || e.locked || !['text', 'pathText'].includes(e.type)) return;
  editingId = id;
  modal(
    '编辑文字',
    input('图层内容', 'dialog.edit', e.text, { multiline: true }) +
      '<div class="dialog-actions">' +
      button('apply-text', '应用', '', 'primary') +
      '</div>'
  );
  dialog.querySelector('textarea').focus();
}
function resizeDoc(width, height) {
  const w = clamp(Math.round(number(width, doc.width)), 64, 8192),
    h = clamp(Math.round(number(height, doc.height)), 64, 8192);
  const sx = w / doc.width,
    sy = h / doc.height,
    f = Math.min(sx, sy);
  const resize = (e) => {
    e.x *= sx;
    e.y *= sy;
    e.w *= sx;
    e.h *= sy;
    if (e.fontSize) e.fontSize *= f;
    if (e.inkOffset) e.inkOffset *= sy;
    if (e.lineWidths) e.lineWidths = e.lineWidths.map((x) => x * sx);
    if (e.points) e.points = e.points.map(([x, y]) => [x * sx, y * sy]);
    if (e.strokeWidth) e.strokeWidth *= f;
    if (e.radius) e.radius *= f;
    if (e.cropX) e.cropX *= sx;
    if (e.cropY) e.cropY *= sy;
  };
  doc.elements.forEach(resize);
  doc.zones.forEach(resize);
  doc.width = w;
  doc.height = h;
  doc.grid.margin = Math.round(doc.grid.margin * f);
  doc.grid.gutter = Math.round(doc.grid.gutter * f);
  if (doc.meta) {
    if (doc.meta.margin != null) doc.meta.margin *= f;
    if (doc.meta.gutter != null) doc.meta.gutter *= f;
  }
  s.zoom = 1;
}
function overlay() {
  const scale = Math.max(0.01, s.scale),
    sw = 1.1 / scale,
    r = 3.7 / scale;
  let out =
    diagnostics && diagnosticMode ? diagnostics.diagnosticOverlay(doc, diagnosticMode, s.scale) : '';
  for (const z of doc.zones) {
    out +=
      '<rect x="' +
      z.x +
      '" y="' +
      z.y +
      '" width="' +
      z.w +
      '" height="' +
      z.h +
      '" fill="#db8652" fill-opacity=".095" stroke="#de834d" stroke-dasharray="' +
      5 / scale +
      ' ' +
      4 / scale +
      '" stroke-width="' +
      sw +
      '" pointer-events="none"/>';
  }
  if (s.compare && isLocalImage(doc.referenceImage))
    return (
      out +
      '<image width="' +
      doc.width +
      '" height="' +
      doc.height +
      '" href="' +
      html(doc.referenceImage) +
      '" preserveAspectRatio="none" opacity=".65" pointer-events="none"/>'
    );
  const b = bounds(current().filter((e) => !e.hidden));
  if (b) {
    out +=
      '<rect x="' +
      b.x +
      '" y="' +
      b.y +
      '" width="' +
      b.w +
      '" height="' +
      b.h +
      '" fill="none" stroke="#5a96ff" stroke-width="' +
      sw +
      '" pointer-events="none"/>';
    if (editable().length)
      for (const [k, x, y] of [
        ['nw', b.x, b.y],
        ['ne', b.x + b.w, b.y],
        ['sw', b.x, b.y + b.h],
        ['se', b.x + b.w, b.y + b.h],
      ]) {
        out +=
          '<rect data-resize="' +
          k +
          '" x="' +
          (x - r) +
          '" y="' +
          (y - r) +
          '" width="' +
          r * 2 +
          '" height="' +
          r * 2 +
          '" stroke="#4c80e4" fill="#fff" stroke-width="' +
          sw +
          '" style="cursor:' +
          k +
          '-resize"/>';
      }
  }
  return out;
}
function paint() {
  const pad = stage.clientWidth < 450 ? 28 : 62,
    vpad = stage.clientHeight < 410 ? 50 : 92;
  const fit = Math.min((stage.clientWidth - pad) / doc.width, (stage.clientHeight - vpad) / doc.height);
  s.scale = clamp(fit * s.zoom, 0.018, 8);
  const w = doc.width * s.scale,
    h = doc.height * s.scale;
  Object.assign($('#board-wrap').style, { width: w + 'px', height: h + 'px' });
  Object.assign(board.style, { width: w + 'px', height: h + 'px' });
  board.dataset.tool = s.tool;
  board.innerHTML = artwork(doc, {
    interactive: true,
    guides: s.guides,
    scale: s.scale,
    overlay: overlay(),
    prefix: 'canvas-',
  });
  $('#board-name').textContent = doc.name;
  $('#board-size').textContent = doc.width + ' × ' + doc.height;
  $('#zoom').textContent = Math.round(s.scale * 100) + '%';
  const info = s.selection.length
    ? '已选 ' + s.selection.length + ' 个图层'
    : doc.meta?.strategy || modes[doc.mode] || '画布';
  $('#canvas-status').textContent = info + '　/　' + doc.elements.length + ' 层';
}
function toolsBar() {
  $('.toolbar [data-action=diagnose]').setAttribute('aria-pressed', String(Boolean(diagnosticMode)));
  for (const name of ['select', 'path', 'zone', 'guides'])
    $('.toolbar [data-action="' + name + '"]').setAttribute(
      'aria-pressed',
      String(name === 'guides' ? s.guides : s.tool === name)
    );
  $('.toolbar [data-action=undo]').disabled = !undo.length;
  $('.toolbar [data-action=redo]').disabled = !redo.length;
}
function render(preserveInputs = false) {
  for (const [el, on] of [
    ['candidates', s.left === 'candidates'],
    ['layers', s.left === 'layers'],
    ['props', s.right === 'props'],
    ['layout', s.right === 'layout'],
  ])
    $('#' + el + '-tab').setAttribute('aria-selected', String(on));
  const left = $('#left-content'),
    right = $('#right-content');
  const lScroll = left.scrollTop,
    rScroll = right.scrollTop;
  const newLeft = leftPanel(doc, s, deck, index),
    newRight = s.right === 'layout' ? layoutPanel(doc, s) : propsPanel(doc, s);
  if (preserveInputs) {
    syncPanel(left, newLeft);
    syncPanel(right, newRight);
  } else {
    left.innerHTML = newLeft;
    right.innerHTML = newRight;
  }
  left.scrollTop = lScroll;
  right.scrollTop = rScroll;
  $('#layer-count').textContent = String(doc.elements.length);
  if (document.activeElement !== $('#project-name')) $('#project-name').value = doc.name;
  paint();
  toolsBar();
  showDirty();
}
function fitResult(d, seed, previous) {
  const custom = d.fonts.find((f) => f.name === d.fontPair);
  const keep = new Set(
    (previous?.elements || [])
      .filter(
        (e) =>
          !e.locked &&
          e.role !== 'background' &&
          (e.type === 'pathText' ||
            e.role === 'decoration' ||
            (e.type === 'image' && e.role === 'image'))
      )
      .map((e) => e.id)
  );
  const active = keep.size
    ? {
        ...previous,
        elements: previous.elements.map((e) => (keep.has(e.id) ? { ...e, locked: true } : e)),
      }
    : previous;
  const result = generateLayout({
    width: d.width,
    height: d.height,
    fields: d.fields,
    seed,
    mode: d.mode,
    background: { ...(d.background || {}), paper: d.paper },
    grid: d.grid,
    zones: d.zones,
    reference: d.reference,
    previous: active,
    fontPair: custom
      ? { display: custom.name, body: custom.name, zh: custom.name }
      : FONTS[d.fontPair] || d.fontPair,
    spacing: d.spacing,
  });
  for (const e of result.elements) if (keep.has(e.id)) e.locked = false;
  if (d.background) {
    const old = previous?.elements.find((e) => e.role === 'background'),
      next = result.elements.find((e) => e.role === 'background');
    if (old && next && d.imageEffect==='diffusion' && !d.visualStyle) next.src=old.src;
    if (old && next)
      for (const k of ['cropX', 'cropY', 'cropZoom', 'opacity', 'mask', 'hidden'])
        if (k in old) next[k] = old[k];
  }
  return result;
}
let plateRequest = 0;
async function updatePhoto(setting = {}) {
  const request=++plateRequest, original=doc, started=revision;
  const candidate={...doc,...setting}, src=candidate.background?.src;
  let plate, rendered=src;
  if(candidate.visualStyle){
    plate=stylePlate(candidate,await prepareStyleImage(src,candidate.visualStyle,candidate.styleSource));
  }else if(src && candidate.imageEffect==='diffusion'){
    rendered=freePhoto(await prepareStyleImage(src),candidate.imageEffect,candidate.effectFocus);
  }
  if(request!==plateRequest || original!==doc || started!==revision)return;
  edit(()=>{
    Object.assign(doc,setting);
    const old=doc.elements.find(el=>el.role==='background');
    if(plate){
      doc.elements=doc.elements.filter(el=>el.role!=='background');
      doc.elements.unshift(plate);
    }else if(old && old.id!=='style-plate'){
      old.src=rendered || old.src;
    }else{
      doc.elements=doc.elements.filter(el=>el.id!=='style-plate');
      if(src){setBackground(doc.background);doc.elements[0].src=rendered;}
    }
  });
}
async function applyVisualStyle(preset, setting) {
  const request=++plateRequest;
  const candidate = {...doc, ...setting, visualStyle: preset};
  const original = doc, started = revision;
  const image = await prepareStyleImage(candidate.background?.src,preset,candidate.styleSource);
  if (request!==plateRequest || doc !== original || started !== revision) return;
  const result = composeStyle(candidate, setting?.seed ?? doc.seed, image);
  if (!result.meta.accepted) return message(result.meta.reason);
  begin();
  refresh();
  Object.assign(doc, candidate, result);
  s.selection = [];
  s.left = 'candidates';
  deck.push(snapshot(doc));
  index = deck.length - 1;
  changed();
}

function generate() {
  if (
    !doc.reference &&
    !doc.elements.some((e) => e.type === 'text' || e.type === 'pathText') &&
    !Object.values(doc.fields).some((v) => (Array.isArray(v) ? v.length : String(v).trim()))
  ) {
    s.right = 'layout';
    render();
    $('#right-content [data-key="field.title"]')?.focus();
    message('先填入标题或正文，再抽取版式');
    return;
  }
  const seed = doc.seed + 1;
  if (doc.visualStyle) return applyVisualStyle(doc.visualStyle, {seed});
  const result = fitResult(doc, seed, doc);
  if (!result.meta.accepted) {
    edit(() => {
      doc.meta = { ...doc.meta, ...result.meta };
      doc.seed = seed;
    });
    message(result.meta.reason || '当前约束下无法排入全部文案');
    return;
  }
  begin();
  refresh();
  Object.assign(doc, result, { seed });
  deck.push(snapshot(doc));
  index = deck.length - 1;
  s.selection = [];
  s.compare = false;
  s.left = 'candidates';
  s.onlyFavorites = false;
  changed();
}
function chooseCandidate(i) {
  if (!deck[i] || i === index) return;
  begin();
  refresh();
  replaceSnapshot(doc, copy(deck[i]));
  index = i;
  s.selection = [];
  s.compare = false;
  changed();
  loadFonts();
}
function textChange(e, value) {
  e.text = value;
  if (e.needsReview) e.needsReview = false;
  delete e.lineWidths;
  const r = doc.reference?.elements?.find((x) => x.id === (e.referenceId || e.id));
  if (r) {
    r.text = value;
    r.needsReview = false;
    r.sourceText = value;
    delete r.lineWidths;
  }
  if (e.field && fieldKeys.includes(e.field)) {
    doc.fields[e.field] = value;
    e.sourceText = value;
  } else if (e.field?.startsWith('extra:')) {
    const i = Number(e.field.slice(6));
    if (doc.fields.extra?.[i]) doc.fields.extra[i].text = value;
  }
}
function applyKey(k, value, el) {
  if (!k || k.startsWith('dialog.')) return;
  if (k === 'imageEffect' || k === 'effectFocus' || k === 'editorialFocus') return updatePhoto({[k]:value});
  if (k === 'styleSource') {
    if(value==='import') {
      render();
      return file('image/*', f => imageFile(f,'background'));
    }
    return updatePhoto({styleSource:value});
  }
  if (k === 'composition') return applyVisualStyle(doc.visualStyle,{composition:value,seed:0});
  if (k === 'visualStyle') {
    const preset = cards[value];
    if (!preset) {
      return updatePhoto({visualStyle:null});
    }
    const previous = cards[doc.visualStyle];
    const customPalette = {...doc.customPalette};
    const palette = {};
    for (const key of ['paper', 'ink', 'accent']) {
      // Recover customized colors in projects saved before palette edits were tracked.
      if (previous && !doc.customPalette && doc[key]?.toLowerCase() !== previous[key].toLowerCase())
        customPalette[key] = true;
      palette[key] = customPalette[key] ? doc[key] : preset[key];
    }
    return applyVisualStyle(value, {seed: 0, ...palette, customPalette});
  }
  if (doc.visualStyle && k==='paper')
    return updatePhoto({paper:value,customPalette:{...doc.customPalette,paper:true}});
  if (doc.visualStyle && k === 'accent')
    return applyVisualStyle(doc.visualStyle, {accent: value, customPalette: {...doc.customPalette, accent: true}});
  if (k === 'size') {
    if (value === 'fit-stage') {
      edit(() =>
        resizeDoc(Math.round((doc.height * stage.clientWidth) / stage.clientHeight), doc.height)
      );
      return;
    }
    if (value === 'ref-size' && doc.reference) {
      edit(() => resizeDoc(doc.reference.width, doc.reference.height));
      return;
    }
    if (value === 'custom') {
      sizeDialog();
      return;
    }
    const [w, h] = value.split('x').map(Number);
    edit(() => resizeDoc(w, h));
    return;
  }
  if (k.startsWith('item.') && !editable().length) {
    message('请先解锁图层');
    render();
    return;
  }
  let v = value;
  if (el?.type === 'number') {
    if (value === '' || !Number.isFinite(Number(v))) {
      render();
      return;
    }
    v = clamp(
      Number(v),
      el.min !== '' ? Number(el.min) : -Infinity,
      el.max !== '' ? Number(el.max) : Infinity
    );
  }
  edit(() => {
    if (k === 'paper' || k === 'ink') doc.customPalette = {...doc.customPalette, [k]: true};
    if (k === 'paper') {
      doc.paper = value;
      return;
    }
    if (k === 'ink') {
      for (const layer of doc.elements.filter(layer => layer.type === 'text' && !layer.locked && !layer.styleColor && layer.color === doc.ink))
        layer.color = value;
      doc.ink = value;
      return;
    }
    if (k === 'fontPair') {
      doc.fontPair = value;
      return;
    }
    if (k === 'spacing') {
      doc.spacing = Number(value);
      return;
    }
    const [group, key] = k.split('.');
    if (group === 'grid') {
      doc.grid[key] = key === 'locked' ? el.checked : Math.round(v);
      if (key === 'locked') s.guides = el.checked;
      return;
    }
    if (group === 'doc') {
      resizeDoc(key === 'width' ? v : doc.width, key === 'height' ? v : doc.height);
      return;
    }
    if (group === 'field') {
      const before = doc.fields[key];
      doc.fields[key] = value;
      for (const e of doc.elements)
        if (
          !e.locked &&
          e.type === 'text' &&
          (e.field === key ||
            (!e.field && e.role === key) ||
            (e.sourceText === before && e.role === key))
        )
          textChange(e, value);
      return;
    }
    if (group === 'extra') {
      const f = doc.fields.extra[Number(key)];
      if (f && typeof f === 'object') f.text = value;
      else doc.fields.extra[Number(key)] = { role: 'note', text: value };
      return;
    }
    if (group === 'item')
      for (const e of editable()) {
        if (key === 'ratioLocked' || key === 'outlineOnly') e[key] = el.checked;
        else if (key === 'text') textChange(e, value);
        else if (e.ratioLocked && ['w', 'h'].includes(key)) {
          const f = v / e[key];
          e.w *= f;
          e.h *= f;
          if (e.fontSize) e.fontSize *= f;
          if (e.lineWidths) e.lineWidths = e.lineWidths.map((x) => x * f);
        } else {
          if (key === 'color' && e.id.startsWith('style:')) e.styleColor = v;
          e[key] = key === 'opacity' ? v / 100 : key === 'fontWeight' ? Number(v) : v;
          if (['fontFamily', 'fontSize', 'tracking'].includes(key)) {
            delete e.lineWidths;
            e.fitWidth = false;
          }
        }
      }
  }, Boolean(el));
}
function addItem(e) {
  edit(() => {
    doc.elements.push(e);
    s.selection = [e.id];
    s.right = 'props';
    s.left = 'layers';
  });
}
function addText() {
  const f = Math.round(Math.min(doc.width, doc.height) * 0.085);
  addItem({
    id: uid(),
    type: 'text',
    role: 'note',
    x: doc.width * 0.2,
    y: doc.height * 0.34,
    w: doc.width * 0.57,
    h: f * 1.25,
    text: '输入文字',
    fontFamily: 'Helvetica Neue',
    fontSize: f,
    fontWeight: 600,
    color: doc.ink,
    lineHeight: 1.1,
    align: 'left',
  });
  editText(s.selection[0]);
}
function shapes() {
  const types = [
    ['rect', '矩形'],
    ['circle', '圆形'],
    ['line', '横线'],
    ['star', '四角星'],
    ['plate', '图片占位框'],
  ];
  modal(
    '插入图形',
    '<div class="format-grid">' +
      types.map(([t, l]) => button('place-shape', l, t, 'format', 'data-shape="' + t + '"')).join('') +
      '</div>'
  );
}
function addShape(t) {
  close();
  const m = Math.min(doc.width, doc.height);
  addItem({
    id: uid(),
    type: 'shape',
    role: 'decoration',
    shape: t,
    x: doc.width * 0.29,
    y: doc.height * 0.34,
    w: t === 'line' ? m * 0.36 : m * 0.22,
    h: t === 'line' ? m * 0.004 : m * 0.22,
    fill: t === 'plate' ? '#d8dcd0' : doc.ink,
    stroke: t === 'plate' ? '#7d8377' : t === 'line' ? doc.ink : 'none',
    strokeWidth: t === 'line' ? m * 0.004 : t === 'plate' ? 2 : 0,
  });
}
function moveLayers(dir) {
  if (!editable().length) return;
  const ids = new Set(editable().map((e) => e.id)),
    els = doc.elements;
  edit(() => {
    const start = dir > 0 ? els.length - 2 : 1,
      end = dir > 0 ? -1 : els.length;
    for (let i = start; i !== end; i -= dir) {
      if (ids.has(els[i].id) && !ids.has(els[i + dir].id))
        [els[i], els[i + dir]] = [els[i + dir], els[i]];
    }
  });
}
function selectionAction(action) {
  const all = current(),
    movable = editable();
  if (!all.length) return;
  if (!movable.length && !['lock-selection', 'visible-selection'].includes(action)) {
    message('请先解锁图层');
    return;
  }
  if (action === 'forward' || action === 'backward') {
    moveLayers(action === 'forward' ? 1 : -1);
    return;
  }
  if (action === 'align') {
    modal(
      '图层对齐',
      '<div class="format-grid">' +
        [
          ['left', '左边'],
          ['center', '水平居中'],
          ['right', '右边'],
          ['top', '上边'],
          ['middle', '垂直居中'],
          ['bottom', '下边'],
          ['dist-x', '水平等间距'],
          ['dist-y', '垂直等间距'],
        ]
          .map(([v, l]) => button('align-by', l, 'align', 'format', 'data-value="' + v + '"'))
          .join('') +
        '</div>'
    );
    return;
  }
  edit(() => {
    if (action === 'lock-selection') {
      const lock = movable.length > 0;
      all.forEach((e) => (e.locked = lock));
    }
    if (action === 'visible-selection') {
      const hide = all.some((e) => !e.hidden);
      all.forEach((e) => (e.hidden = hide));
    }
    if (action === 'delete') {
      const ids = new Set(movable.map((e) => e.id));
      doc.elements = doc.elements.filter((e) => !ids.has(e.id));
      if (movable.some((e) => e.role === 'background')) {
        doc.background = null;
        doc.video = null;
      }
      for (const e of movable) {
        if (e.field && e.field in doc.fields && !doc.elements.some((x) => x.field === e.field))
          doc.fields[e.field] = '';
        if (doc.reference?.elements)
          doc.reference.elements = doc.reference.elements.filter(
            (x) => x.id !== (e.referenceId || e.id)
          );
      }
      s.selection = [];
    }
    if (action === 'group') {
      const g = uid();
      movable.forEach((e) => (e.group = g));
    }
    if (action === 'ungroup') movable.forEach((e) => delete e.group);
    if (action === 'duplicate') {
      const groups = new Map(),
        copies = movable.map((e) => {
          const n = { ...copy(e), id: uid(), x: e.x + doc.width * 0.015, y: e.y + doc.height * 0.015 };
          if (n.group) {
            if (!groups.has(n.group)) groups.set(n.group, uid());
            n.group = groups.get(n.group);
          }
          delete n.field;
          delete n.referenceId;
          n.role = n.role === 'background' ? 'image' : n.role;
          return n;
        });
      doc.elements.push(...copies);
      s.selection = copies.map((e) => e.id);
    }
    if (action === 'flip-x' || action === 'flip-y') {
      const k = action === 'flip-x' ? 'flipX' : 'flipY';
      movable.forEach((e) => (e[k] = !e[k]));
    }
  });
}
function alignTo(side) {
  const list = editable(),
    b = list.length === 1 ? { x: 0, y: 0, w: doc.width, h: doc.height } : bounds(list);
  if (!b) return;
  if (side.startsWith('dist-')) {
    if (list.length < 3) {
      message('等间距分布需要至少三个未锁定对象');
      return;
    }
    const horizontal = side === 'dist-x',
      pos = horizontal ? 'x' : 'y',
      size = horizontal ? 'w' : 'h';
    const order = list.map((e) => ({ e, r: bounds([e]) })).sort((a, b) => a.r[pos] - b.r[pos]);
    const gap = (b[size] - order.reduce((total, o) => total + o.r[size], 0)) / (order.length - 1);
    close();
    edit(() => {
      let loc = b[pos];
      for (const o of order) {
        o.e[pos] += loc - o.r[pos];
        loc += o.r[size] + gap;
      }
    });
    return;
  }
  close();
  edit(() => {
    for (const e of list) {
      const r = bounds([e]);
      if (side === 'left') e.x += b.x - r.x;
      if (side === 'center') e.x += b.x + b.w / 2 - r.x - r.w / 2;
      if (side === 'right') e.x += b.x + b.w - r.x - r.w;
      if (side === 'top') e.y += b.y - r.y;
      if (side === 'middle') e.y += b.y + b.h / 2 - r.y - r.h / 2;
      if (side === 'bottom') e.y += b.y + b.h - r.y - r.h;
    }
  });
}

async function save(announce = true) {
  const id = doc.id,
    rev = revision;
  try {
    const { project } = await request('/api/projects', 'POST', pack(doc, deck, index));
    if (id === doc.id) {
      doc.version = project.version;
      doc.updatedAt = project.updatedAt;
      if (rev === revision) s.dirty = false;
      showDirty();
      persistSoon();
    }
    if (announce) message('已保存在本机 · 第 ' + project.version + ' 版');
    return true;
  } catch (e) {
    if (e.status === 409) {
      if (announce)
        modal(
          '此项目已有新版本',
          '<p>可以保留当前改动为另一个项目，或打开已保存的最新版本。</p><div class="dialog-actions">' +
            button('save-copy', '另存为新项目', '', 'primary') +
            button('projects', '查看项目', '', 'secondary') +
            '</div>'
        );
      else throw e;
      return false;
    }
    throw e;
  }
}
async function beforeSwitch() {
  if (s.dirty) await save(false);
}
async function projects() {
  modal(
    '本地项目',
    '<div id="project-list">读取中…</div><div class="dialog-actions">' +
      button('import', '导入工程', 'folder', 'secondary') +
      button('new', '新建项目', 'plus', 'primary') +
      '</div><div class="dialog-status" id="dialog-status"></div>'
  );
  const list = await request('/api/projects');
  if (!$('#project-list')) return;
  $('#project-list').innerHTML = list.projects.length
    ? list.projects
        .map(
          (p) =>
            '<div class="project-row"><button data-action="open-project" data-id="' +
            html(p.id) +
            '">' +
            html(p.name) +
            '<span>版本 ' +
            p.version +
            '　' +
            html(new Date(p.updatedAt).toLocaleString('zh-CN', { hour12: false })) +
            '</span></button>' +
            button(
              'remove-project',
              '删除',
              '',
              'inline-link',
              'data-version="' +
                p.version +
                '" data-id="' +
                html(p.id) +
                '" data-name="' +
                html(p.name) +
                '"'
            ) +
            '</div>'
        )
        .join('')
    : '<p class="empty">保存在这台电脑上的项目会出现在这里。</p>';
}
async function openProject(id) {
  await beforeSwitch();
  const { project } = await request('/api/projects/' + encodeURIComponent(id));
  const loaded = unpack(project);
  close();
  reset(loaded.doc, loaded.deck, loaded.index, false);
}
function newWizard() {
  wizard = {
    mode: 'portfolio',
    size: '1920x1080',
    name: '',
    raw: '',
    photo: null,
    ocr: null,
    busy: false,
    referenceCopy: '',
  };
  wizardScreen();
}
function wizardScreen() {
  const w = wizard;
  const modeCards = [
    ['portfolio', '结构化文案'],
    ['blank', '自由搭建'],
    ['reference', '识别参考图'],
  ];
  let body =
    '<div class="new-modes">' +
    modeCards
      .map(
        ([k, l]) =>
          '<button class="mode-card ' +
          (w.mode === k ? 'selected' : '') +
          '" data-action="new-mode" data-mode="' +
          k +
          '"><b>' +
          modes[k] +
          '</b><span>' +
          l +
          '</span></button>'
      )
      .join('') +
    '</div>';
  body += input('项目名', 'dialog.name', w.name, { placeholder: '未命名海报' });
  if (w.mode !== 'reference') body += input('画幅', 'dialog.size', w.size, { options: formats });
  if (w.mode === 'portfolio')
    body += input('文案', 'dialog.raw', w.raw, {
      multiline: true,
      placeholder: '输入标题、署名、日期和说明，每项一行。也可以用「标题：内容」。',
    });
  if (w.mode === 'reference') {
    body += button(
      'wizard-image',
      w.busy ? '正在识别文字…' : w.photo ? '更换参考图' : '选择一张参考图',
      'image',
      'file-card'
    );
    if (w.photo)
      body +=
        '<p class="inline-note">' +
        w.photo.width +
        ' × ' +
        w.photo.height +
        '　' +
        (w.ocr?.lines?.length || 0) +
        ' 行文字</p>';
    body += input('替换文案（可选）', 'dialog.refcopy', w.referenceCopy, {
      multiline: true,
      placeholder: '保留原文或输入需要替换的标题和署名',
    });
  }
  body +=
    '<div class="dialog-actions">' +
    button('new-example', '打开观潮手记样稿', '', 'secondary') +
    button(
      'create',
      w.mode === 'reference' ? '复排参考图' : w.mode === 'blank' ? '创建画布' : '生成封面',
      '',
      'primary',
      w.busy || (w.mode === 'reference' && !w.photo) ? 'disabled' : ''
    ) +
    '</div><div class="dialog-status" id="dialog-status"></div>';
  modal('新建项目', body);
}
async function wizardPhoto(f) {
  const w = wizard;
  if (!w) return;
  w.busy = true;
  wizardScreen();
  try {
    const p = await samplePhoto(await readData(f)),
      o = await recognizeImage(p.src);
    w.photo = p;
    w.ocr = o;
  } finally {
    w.busy = false;
    if (w === wizard && dialog.open) wizardScreen();
  }
}
async function editableReference(ocr, photo, replacement) {
  const ref = referenceLayout(ocr, photo, replacement);
  const media = await referenceMedia(ocr, photo, ref);
  ref.elements = [...media.elements, ...ref.elements];
  ref.meta = { ...ref.meta, mediaNotes: media.notes || [], mediaCount: media.elements.length };
  return ref;
}
async function createWizard() {
  const w = wizard;
  if (!w || w.busy) return;
  let d;
  if (w.mode === 'reference') {
    if (!w.photo) return;
    if (!w.ocr.lines?.length) {
      dialogStatus('没有识别到文字。请换一张有清晰文字的参考图。');
      return;
    }
    const rep = w.referenceCopy.trim() ? parseCopy(w.referenceCopy) : undefined;
    w.busy = true;
    dialogStatus('正在提取文字和非文字区域…');
    let ref;
    try {
      ref = await editableReference(w.ocr, w.photo, rep);
    } finally {
      w.busy = false;
    }
    d = blankDoc({
      ...ref,
      mode: 'reference',
      name: w.name.trim() || ref.fields?.zh || ref.fields?.title || '参考稿',
      reference: { ...ref, id: uid() },
      referenceImage: w.photo.src,
      meta: { strategy: '参考原占位', strategyId: 'ref-original', reference: true },
      seed: 1,
    });
    const r = fitResult(d, 1, null);
    if (r.meta.accepted) Object.assign(d, r);
  } else {
    const [width, height] = w.size.split('x').map(Number);
    const fields = w.mode === 'blank' ? emptyFields() : parseCopy(w.raw.trim());
    if (w.mode === 'portfolio' && !w.raw.trim()) {
      dialogStatus('填写至少一项文案即可生成。');
      dialog.querySelector('[data-key="dialog.raw"]').focus();
      return;
    }
    d = blankDoc({
      width,
      height,
      mode: w.mode,
      fields,
      name: w.name.trim() || fields.zh || fields.title || '未命名海报',
      seed: 1,
    });
    if (w.mode === 'portfolio') {
      const r = fitResult(d, 1, null);
      if (!r.meta.accepted) {
        dialogStatus(r.meta.reason);
        return;
      }
      Object.assign(d, r);
    }
  }
  w.busy = true;
  const createButton = dialog.querySelector('[data-action="create"]');
  if (createButton) createButton.disabled = true;
  try {
    await beforeSwitch();
    if (wizard !== w || !dialog.open) return;
    close();
    wizard = null;
    reset(d);
    message('已创建' + modes[d.mode]);
  } finally {
    w.busy = false;
    if (createButton?.isConnected) createButton.disabled = false;
  }
}
function sample() {
  const initial = blankDoc({
    name: '观潮手记', width: 1080, height: 1440,
    fields: {...SAMPLE_FIELDS},
  });
  const result = fitResult(initial, 1, null);
  if (result.meta.accepted) Object.assign(initial, result, {seed: 1});
  reset(initial, [snapshot(initial)], 0, false);
}
function sizeDialog() {
  modal(
    '自定义画幅',
    '<div class="field-pair">' +
      input('宽度 px', 'dialog.width', doc.width, { type: 'number', min: 64, max: 8192 }) +
      input('高度 px', 'dialog.height', doc.height, { type: 'number', min: 64, max: 8192 }) +
      '</div><div class="dialog-actions">' +
      button('apply-size', '应用', '', 'primary') +
      '</div><div class="dialog-status" id="dialog-status"></div>'
  );
}
function pasteDialog() {
  modal(
    '粘贴全文',
    input('标题、署名、正文及日期', 'dialog.copy', '', {
      multiline: true,
      placeholder: '按原始顺序粘贴文案，每项一行',
    }) +
      '<div class="dialog-actions">' +
      button('apply-copy', '解析到文案栏', '', 'primary') +
      '</div>'
  );
  dialog.querySelector('textarea').focus();
}
function exportDialog() {
  let entries = [
    ['png', 'PNG', '位图海报'],
    ['svg', 'SVG', '可编辑文字和矢量'],
    ['outline', 'SVG 转曲', '文字转为路径'],
    ['pdf', 'PDF', '同尺寸页面'],
    ['psd', 'PSD', '独立像素图层'],
    ['json', '工作台工程', '画板、候选与素材'],
    ['pianke', '兼容工程', '可编辑 .pianke.json'],
    ['preview', '本机预览链接', '打开、更新或关闭预览'],
    ['motion', '静态稿动效', '4 秒循环'],
    ['mp4', 'MP4', '视频底板 · 最长 3 秒'],
    ['live', 'Live Photo', '配对的 JPEG 和 MOV'],
  ];
  modal(
    '导出作品',
    input('PNG 导出倍率', 'dialog.exportscale', exportScale, {
      options: [
        [1, '1× 原尺寸'],
        [2, '2× · 最长边 4096 px'],
      ],
    }) +
      input('静态稿动效', 'dialog.motion', motionStyle, {
        options: [
          ['float', '浮动'],
          ['breathe', '呼吸'],
          ['swing', '摇摆'],
          ['stagger', '依次浮现'],
          ['drift', '漂移'],
          ['ripple', '涟漪'],
          ['wander', '漫游'],
          ['orbit', '环绕'],
        ],
      }) +
      '<div class="format-grid">' +
      entries
        .map(
          ([k, t, sub]) =>
            '<button data-action="export-kind" data-kind="' +
            k +
            '" class="format"><b>' +
            t +
            '</b><span>' +
            sub +
            '</span></button>'
        )
        .join('') +
      '</div><div class="dialog-status" id="dialog-status"></div>'
  );
}
async function previewDialog() {
  const result = await request('/api/previews/' + encodeURIComponent(doc.id));
  const u = result.url ? new URL(result.url, location.origin).href : null;
  modal(
    '本机预览链接',
    '<p>链接在这台电脑上展示已保存的静态海报。更新链接后，预览才会随当前稿改变。</p>' +
      (u
        ? '<a href="' +
          html(u) +
          '" target="_blank" rel="noopener" class="preview-link">打开当前预览 ↗</a>'
        : '') +
      '<div class="dialog-actions">' +
      (u
        ? button('revoke-preview', '关闭链接', '', 'secondary') +
          button('copy-preview', '复制链接', '', 'secondary', 'data-value="' + html(u) + '"')
        : '') +
      button('make-preview', u ? '更新预览' : '生成链接', '', 'primary') +
      '</div><div class="dialog-status" id="dialog-status"></div>'
  );
}
async function performExport(kind) {
  if (kind === 'preview') {
    await previewDialog();
    return;
  }

  if ((kind === 'mp4' || kind === 'live') && !doc.video) {
    dialogStatus(
      '请选择一段本地视频作为底板，再导出' + (kind === 'live' ? ' Live Photo' : ' MP4') + '。'
    );
    file('video/*', async (f) => {
      await videoBackground(f);
      exportDialog();
      await performExport(kind);
    });
    return;
  }
  const controls = [...dialog.querySelectorAll('[data-kind]')];
  controls.forEach((b) => (b.disabled = true));
  dialogStatus('正在生成文件…');
  try {
    if (kind === 'json')
      download(
        JSON.stringify(pack(doc, deck, index), null, 2),
        safeText(doc.name) + '.artnow.json',
        'application/json'
      );
    else if (kind === 'pianke') {
      const { preparePiankeMedia, exportPianke } = await import('./interchange.js');
      const project = { ...doc, candidates: deck, activeCandidate: index };
      await preparePiankeMedia(project);
      download(
        JSON.stringify(exportPianke(project), null, 2),
        safeText(doc.name) + '.pianke.json',
        'application/json'
      );
    } else
      await exportPoster(doc, kind, {
        video: doc.video?.src,
        scale: kind === 'png' ? exportScale : 1,
        motion: motionStyle,
      });
    dialogStatus('文件已生成。');
  } finally {
    controls.forEach((b) => (b.disabled = false));
  }
}
async function openFile(f) {
  const data = JSON.parse(await f.text());
  let loaded;
  if (
    data?.format === 'artnow-local-studio' ||
    (Array.isArray(data?.elements) && data.width && data.height)
  )
    loaded = unpack(data);
  else {
    const { importPianke } = await import('./interchange.js');
    loaded = unpack(importPianke(data));
  }
  loaded.doc.id = uid();
  loaded.doc.version = 0;
  delete loaded.doc.updatedAt;
  await beforeSwitch();
  close();
  reset(loaded.doc, loaded.deck, loaded.index);
  message('工程已导入');
}
async function imageFile(f, action) {
  const photo = await samplePhoto(await readData(f)),
    id = uid();
  if (action === 'background') {
    edit(() => {
      doc.video = null;
      setBackground(photo);
      if (doc.visualStyle) doc.styleSource = 'upload';
    });
    if (doc.visualStyle || doc.imageEffect==='diffusion') await updatePhoto();
    return;
  }
  if (action === 'replace-image' || action === 'fill-frame') {
    const e = editable()[0];
    if (!e) return;
    edit(() => {
      Object.assign(e, { type: 'image', src: photo.src, cropZoom: 1, cropX: 0, cropY: 0 });
      if (e.role === 'background') {
        doc.background = photo;
        delete e.plateKey;
        doc.video = null;
      }
    });
    if (e.role === 'background' && (doc.visualStyle || doc.imageEffect === 'diffusion')) await updatePhoto();
    return;
  }
  const w = doc.width * 0.42,
    h = (w * photo.height) / photo.width,
    maxH = doc.height * 0.52,
    m = Math.min(1, maxH / h);
  addItem({
    id,
    type: 'image',
    role: 'image',
    src: photo.src,
    x: (doc.width - w * m) / 2,
    y: (doc.height - h * m) / 2,
    w: w * m,
    h: h * m,
    mask: 'rect',
    cropZoom: 1,
  });
}
function setBackground(photo) {
  doc.background = photo;
  doc.elements = doc.elements.filter((e) => e.role !== 'background');
  doc.elements.unshift({
    id: 'background-image',
    type: 'image',
    role: 'background',
    src: photo.src,
    x: 0,
    y: 0,
    w: doc.width,
    h: doc.height,
    opacity: 1,
    rotation: 0,
    locked: false,
  });
}
async function replaceReference(f) {
  const photo = await samplePhoto(await readData(f)),
    ocr = await recognizeImage(photo.src);
  if (!ocr.lines.length) throw new Error('没有识别到可编辑文字');
  const ref = await editableReference(ocr, photo);
  edit(() => {
    Object.assign(doc, {
      width: ref.width,
      height: ref.height,
      elements: copy(ref.elements),
      paper: ref.paper,
      ink: ref.ink,
      fields: ref.fields,
      reference: { ...ref, id: uid() },
      referenceImage: photo.src,
      mode: 'reference',
      background: null,
      video: null,
      zones: [],
      meta: { strategy: '参考原占位', strategyId: 'ref-original' },
    });
    s.selection = [];
    s.zoom = 1;
  });
}
async function videoBackground(f) {
  const src = await readData(f),
    video = document.createElement('video');
  video.preload = 'auto';
  video.muted = true;
  const frame = await new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error('无法读取视频的第一帧，请使用浏览器可播放的视频。')),
      18000
    );
    video.onloadeddata = () => {
      clearTimeout(timer);
      try {
        const c = document.createElement('canvas'),
          ratio = Math.min(1, 1920 / Math.max(video.videoWidth, video.videoHeight));
        c.width = video.videoWidth * ratio;
        c.height = video.videoHeight * ratio;
        c.getContext('2d').drawImage(video, 0, 0, c.width, c.height);
        resolve(c.toDataURL('image/png'));
      } catch (e) {
        reject(e);
      }
    };
    video.onerror = () => {
      clearTimeout(timer);
      reject(new Error('无法读取这段视频。'));
    };
    video.src = src;
  });
  const photo = await samplePhoto(frame);
  edit(() => {
    setBackground(photo);
    doc.video = { src, name: f.name, duration: Math.min(3, video.duration || 3) };
  });
  if(doc.visualStyle || doc.imageEffect==='diffusion') await updatePhoto();
  video.removeAttribute('src');
  video.load();
}
function previewVideo() {
  if (!doc.video) return;
  const transparent = { ...doc, elements: doc.elements.filter((e) => e.role !== 'background') };
  modal(
    '视频底板',
    '<div style="position:relative;width:100%;aspect-ratio:' +
      doc.width +
      '/' +
      doc.height +
      ';overflow:hidden"><video id="motion-preview" style="width:100%;height:100%;object-fit:cover" playsinline muted autoplay></video><div class="video-overlay" style="position:absolute;inset:0;pointer-events:none">' +
      artwork(transparent, { transparent: true, prefix: 'motion-' }) +
      '</div></div><p class="inline-note">播放前 3 秒</p>'
  );
  const v = $('#motion-preview');
  v.src = doc.video.src;
  v.addEventListener('timeupdate', () => {
    if (v.currentTime >= Math.min(3, doc.video?.duration || 3)) v.currentTime = 0;
  });
  v.loop = true;
}
async function fontFile(f) {
  const src = await readData(f);
  const name =
    f.name
      .replace(/\.[^.]+$/, '')
      .replace(/[^\p{L}\p{N} ._-]/gu, '')
      .slice(0, 75) || '自定义字体';
  const face = await new FontFace(name, 'url(' + src + ')').load();
  document.fonts.add(face);
  edit(() => {
    doc.fonts = (doc.fonts || []).filter((x) => x.name !== name).concat({ name, src });
    doc.fontPair = name;
    for (const e of editable().filter((e) => ['text', 'pathText'].includes(e.type))) {
      e.fontFamily = name;
      delete e.lineWidths;
      e.fitWidth = false;
    }
  });
  message('已载入字体 ' + name);
}
function audit() {
  const {description, overlapPairs, outsideSafe} = diagnosticSummary(doc);
  modal('网格审核', '<p>' + html(description) + '</p><p>' +
    html('文字框重叠 ' + overlapPairs + ' 对，超出安全区 ' + outsideSafe + ' 项。') + '</p>');
}

const selectedActions = [
  'delete',
  'duplicate',
  'lock-selection',
  'visible-selection',
  'forward',
  'backward',
  'group',
  'ungroup',
  'flip-x',
  'flip-y',
  'align',
];
async function action(name, el, evt) {
  if (selectedActions.includes(name)) {
    selectionAction(name);
    return;
  }
  switch (name) {
    case 'new':
      newWizard();
      break;
    case 'new-mode':
      wizard.mode = el.dataset.mode;
      wizardScreen();
      break;
    case 'wizard-image':
      file('image/*', wizardPhoto);
      break;
    case 'new-example':
      await beforeSwitch();
      close();
      sample();
      break;
    case 'create':
      await createWizard();
      break;
    case 'projects':
      await projects();
      break;
    case 'open-project':
      await openProject(el.dataset.id);
      break;
    case 'remove-project':
      choice = { id: el.dataset.id, version: el.dataset.version };
      modal(
        '删除本地项目',
        '<p>将删除「' +
          html(el.dataset.name) +
          '」保存在本机的版本。</p><div class="dialog-actions">' +
          button('projects', '取消', '', 'secondary') +
          button('confirm-remove', '删除项目', '', 'primary') +
          '</div><div class="dialog-status" id="dialog-status"></div>'
      );
      break;
    case 'confirm-remove': {
      const removeId = choice.id;
      await request(
        '/api/projects/' +
          encodeURIComponent(removeId) +
          '?version=' +
          encodeURIComponent(choice.version),
        'DELETE'
      );
      if (doc.id === removeId) {
        doc.id = uid();
        doc.version = 0;
        delete doc.updatedAt;
        s.dirty = true;
        persistSoon();
        showDirty();
      }
      await projects();
      break;
    }
    case 'import':
      file('.json,application/json', openFile);
      break;
    case 'save':
      await save();
      break;
    case 'save-copy':
      doc.id = uid();
      doc.version = 0;
      doc.name = doc.name + ' 副本';
      s.dirty = true;
      await save();
      close();
      render();
      break;
    case 'make-preview': {
      dialogStatus('正在保存预览…');
      await save(false);
      const factor = Math.min(1, 1920 / Math.max(doc.width, doc.height));
      const png = await raster(artwork(doc), doc.width * factor, doc.height * factor);
      await request('/api/previews/' + encodeURIComponent(doc.id), 'POST', {
        version: doc.version,
        png,
      });
      await previewDialog();
      break;
    }
    case 'revoke-preview':
      await request('/api/previews/' + encodeURIComponent(doc.id), 'DELETE');
      await previewDialog();
      dialogStatus('预览链接已关闭');
      break;
    case 'copy-preview':
      await navigator.clipboard.writeText(el.dataset.value);
      dialogStatus('已复制本机预览链接');
      break;
    case 'style-gallery':
      modal('看图选风格','<div class="style-gallery">'+Object.entries(cards).map(([id,card])=>
        '<button type="button" data-action="choose-style" data-value="'+id+'" aria-pressed="'+(doc.visualStyle===id)+'">'+
        '<img src="./styles/previews/'+id+'.jpg" alt=""><span>'+html(card.name)+'</span></button>'
      ).join('')+'</div>');
      break;
    case 'choose-style':
      close();
      await applyKey('visualStyle',el.dataset.value);
      break;
    case 'export':
      exportDialog();
      break;
    case 'export-kind':
      await performExport(el.dataset.kind);
      break;
    case 'close':
      close();
      break;
    case 'generate':
      await generate();
      break;
    case 'favorite': {
      const count = deck.filter((p) => p.meta?.favorite).length;
      if (!doc.meta?.favorite && count >= 24) {
        message('一个项目最多收藏 24 个构图');
        break;
      }
      edit(() => {
        doc.meta.favorite = !doc.meta.favorite;
      });
      break;
    }
    case 'filter-favorite':
      s.onlyFavorites = !s.onlyFavorites;
      render();
      if (s.onlyFavorites && !deck.some((p) => p.meta?.favorite))
        message('还没有收藏的方案，可先收藏当前版式');
      break;
    case 'custom-spacing':
      modal(
        '自定义信息间距',
        input('单位 px', 'dialog.spacing', doc.spacing || 16, { type: 'number', min: 4, max: 400 }) +
          '<div class="dialog-actions">' +
          button('set-spacing', '应用', '', 'primary') +
          '</div>'
      );
      break;
    case 'set-spacing': {
      const n = Number(dialog.querySelector('[data-key="dialog.spacing"]').value);
      if (!Number.isFinite(n) || n < 4 || n > 400) {
        message('间距范围为 4 至 400 px');
        break;
      }
      close();
      edit(() => (doc.spacing = Math.round(n)));
      break;
    }
    case 'sample-spacing':
      pickLine = true;
      tool('select');
      message('点选一行文字，将它的行高作为间距单位');
      break;
    case 'candidate':
      chooseCandidate(Number(el.dataset.index));
      break;
    case 'candidates':
    case 'layers':
      s.left = name;
      render();
      break;
    case 'layout':
    case 'props':
      s.right = name;
      render();
      break;
    case 'layer': {
      const id = el.dataset.id;
      selection(
        evt?.shiftKey
          ? s.selection.includes(id)
            ? s.selection.filter((x) => x !== id)
            : s.selection.concat(id)
          : [id]
      );
      break;
    }
    case 'lock':
    case 'eye': {
      const e = doc.elements.find((e) => e.id === el.dataset.id);
      if (e)
        edit(() => {
          const k = name === 'lock' ? 'locked' : 'hidden';
          e[k] = !e[k];
        });
      break;
    }
    case 'select':
    case 'path':
    case 'zone':
      tool(name);
      break;
    case 'text':
      addText();
      break;
    case 'shape':
      shapes();
      break;
    case 'place-shape':
      addShape(el.dataset.shape);
      break;
    case 'align-by':
      alignTo(el.dataset.value);
      break;
    case 'image':
    case 'background':
    case 'fill-frame':
    case 'replace-image':
      file('image/*', (f) => imageFile(f, name));
      break;
    case 'video':
      file('video/*', videoBackground);
      break;
    case 'preview-video':
      previewVideo();
      break;
    case 'font':
      file('.ttf,.otf,.woff,.woff2,font/*', fontFile);
      break;
    case 'clear-bg':
      edit(() => {
        doc.background = null;
        doc.video = null;
        doc.elements = doc.elements.filter((e) => e.role !== 'background');
        s.selection = [];
      });
      break;
    case 'replace-reference':
      file('image/*', replaceReference);
      break;
    case 'review-ocr': {
      const items = doc.elements.filter((e) => e.type === 'text' && e.needsReview);
      modal(
        '识别校对',
        '<p class="inline-note">点选一行，核对并应用文字。确定原文正确也可以直接应用。</p>' +
          items
            .map((e) =>
              button('review-row', e.text, 'text', 'project-row', 'data-id="' + html(e.id) + '"')
            )
            .join('')
      );
      break;
    }
    case 'review-row': {
      const id = el.dataset.id;
      selection([id]);
      editText(id);
      break;
    }
    case 'compare':
      s.compare = !s.compare;
      render();
      break;
    case 'clear-zones':
      edit(() => (doc.zones = []));
      break;
    case 'swatch':
      applyKey(el.dataset.for, el.dataset.value);
      break;
    case 'apply-text': {
      const e = doc.elements.find((x) => x.id === editingId);
      if (e && !e.locked) edit(() => textChange(e, dialog.querySelector('textarea').value));
      close();
      break;
    }
    case 'apply-size': {
      const ww = Number(dialog.querySelector('[data-key="dialog.width"]').value),
        hh = Number(dialog.querySelector('[data-key="dialog.height"]').value);
      if (![ww, hh].every((n) => n >= 64 && n <= 8192)) {
        dialogStatus('宽高范围为 64 至 8192 px');
        return;
      }
      edit(() => resizeDoc(ww, hh));
      close();
      break;
    }
    case 'add-field':
      edit(() => {
        s.expanded = true;
        (doc.fields.extra ||= []).push({ role: 'note', text: '' });
      });
      break;
    case 'paste':
      pasteDialog();
      break;
    case 'apply-copy': {
      const text = dialog.querySelector('textarea').value.trim();
      if (!text) return;
      const fields = parseCopy(text);
      edit(() => {
        doc.fields = fields;
        s.right = 'layout';
        s.expanded = true;
      });
      close();
      message('已拆分为可编辑字段，下次抽卡将使用整份文案');
      break;
    }
    case 'guides':
      s.guides = !s.guides;
      paint();
      toolsBar();
      break;
    case 'fit':
      s.zoom = 1;
      paint();
      break;
    case 'zoom-in':
    case 'zoom-out':
      s.zoom = clamp(s.zoom * (name === 'zoom-in' ? 1.25 : 0.8), 0.2, 8);
      paint();
      break;
    case 'undo':
    case 'redo':
      travel(name);
      break;
    case 'diagnose': {
      diagnostics = await import('./diagnostics.js');
      const m = diagnostics.diagnosticSummary(doc);
      modal(
        '版面诊断',
        '<p class="inline-note">文字覆盖 ' +
          (m.coverage * 100).toFixed(1) +
          '%　·　' +
          m.groups +
          ' 个语义组　·　' +
          m.overlapPairs +
          ' 对文字框相交</p><div class="format-grid">' +
          [
            ['skeleton', '骨架', '主次与语义分组'],
            ['density', '密度', '文字占位热度'],
            ['space', '空间', '安全区与留白'],
            ['none', '关闭', '返回画布'],
          ]
            .map(
              ([k, t, h]) =>
                '<button class="format" data-action="diagnostic-mode" data-value="' +
                k +
                '"><b>' +
                t +
                '</b><span>' +
                h +
                '</span></button>'
            )
            .join('') +
          '</div>'
      );
      break;
    }
    case 'diagnostic-mode':
      diagnosticMode = el.dataset.value === 'none' ? null : el.dataset.value;
      close();
      paint();
      toolsBar();
      break;
    case 'picker-ink': {
      if (!window.EyeDropper) {
        const col = $('#right-content [data-key="item.color"]');
        if (col) col.click();
        break;
      }
      try {
        const { sRGBHex } = await new EyeDropper().open();
        applyKey('item.color', sRGBHex);
      } catch (e) {
        if (e.name !== 'AbortError') throw e;
      }
      break;
    }
    case 'auto-ink': {
      const reader = photoReader(doc.background, doc.width, doc.height);
      edit(() => {
        for (const e of editable().filter((x) => x.type === 'text' || x.type === 'pathText'))
          e.color = reader ? reader.read(e).ink : inkOnPaper(doc.paper);
      });
      break;
    }
    case 'use-bg-reference': {
      const bg = doc.background;
      if (!bg) break;
      message('正在识别底图文字');
      const o = await recognizeImage(bg.src);
      if (!o.lines?.length) throw new Error('没有识别到可编辑文字');
      const ref = await editableReference(o, bg);
      edit(() => {
        Object.assign(doc, {
          width: ref.width,
          height: ref.height,
          elements: copy(ref.elements),
          paper: ref.paper,
          ink: ref.ink,
          fields: ref.fields,
          reference: { ...ref, id: uid() },
          referenceImage: bg.src,
          mode: 'reference',
          background: null,
          video: null,
          zones: [],
          meta: { strategy: '参考原占位', strategyId: 'ref-original' },
        });
        s.selection = [];
        s.zoom = 1;
      });
      break;
    }
    case 'audit':
      await audit();
      break;
    case 'shortcuts':
      modal(
        '快捷键',
        '<dl class="shortcuts">' +
          [
            ['选择', 'V'],
            ['添加文字', 'T'],
            ['路径文字 / 避让区', 'P / A'],
            ['显示网格', 'G'],
            ['抽一张', '⌘ / Ctrl + Enter'],
            ['多选', 'Shift + 单击'],
            ['移动 / 快速移动', '方向键 / Shift + 方向键'],
            ['平移', '空格或中键 + 拖动'],
            ['缩放', '⌘ / Ctrl + 滚轮'],
            ['适应画布', '⌘ / Ctrl + 0'],
            ['复制图层', '⌘ / Ctrl + D'],
            ['保存', '⌘ / Ctrl + S'],
            ['撤销 / 重做', '⌘ / Ctrl + Z / ⇧ Z'],
            ['删除选中对象', 'Delete'],
          ]
            .map(([a, b]) => '<dt>' + a + '</dt><dd>' + b + '</dd>')
            .join('') +
          '</dl>'
      );
      break;
  }
}
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-action]');
  if (el && !el.disabled && !el.closest('#artboard')) action(el.dataset.action, el, e).catch(failure);
});
dialog.addEventListener('close', () => {
  const v = $('#motion-preview');
  if (v) {
    v.pause();
    v.removeAttribute('src');
    v.load();
  }
});
dialog.addEventListener('click', (e) => {
  if (e.target === dialog) {
    const r = dialog.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) close();
  }
});
document.addEventListener('input', (e) => {
  if (!e.target.dataset.key?.startsWith('dialog.')) return;
  const k = e.target.dataset.key.slice(7);
  if (wizard && ['name', 'raw', 'size', 'refcopy'].includes(k))
    wizard[k === 'refcopy' ? 'referenceCopy' : k] = e.target.value;
  if (k === 'exportscale') exportScale = Number(e.target.value);
  if (k === 'motion') motionStyle = e.target.value;
});
document.addEventListener('change', (e) => {
  const el = e.target,
    k = el.dataset.key;
  if (k && !k.startsWith('dialog.')) {
    try {
      Promise.resolve(applyKey(k, el.value, el)).catch(failure);
    } catch (err) {
      failure(err);
    }
  }
  if (el === $('#project-name')) {
    const n = el.value.trim() || '未命名海报';
    if (n !== doc.name) edit(() => (doc.name = n));
    el.value = doc.name;
  }
});
document.addEventListener(
  'toggle',
  (e) => {
    if (e.target.matches?.('[data-details="fields"]') && e.target.isConnected)
      s.expanded = e.target.open;
  },
  true
);
document.addEventListener('keydown', (e) => {
  const mod = e.metaKey || e.ctrlKey,
    key = e.key.toLowerCase();
  if (dialog.open) {
    if (mod && e.key === 'Enter') {
      const apply = dialog.querySelector(
        '[data-action="apply-text"],[data-action="apply-copy"],[data-action="create"]'
      );
      if (apply) {
        e.preventDefault();
        apply.click();
      }
    }
    return;
  }
  if (mod && key === 's') {
    e.preventDefault();
    document.activeElement?.blur();
    save().catch(failure);
    return;
  }
  if (mod && key === 'enter') {
    e.preventDefault();
    document.activeElement?.blur();
    Promise.resolve(generate()).catch(failure);
    return;
  }
  if (e.target.matches('input,textarea,select,[contenteditable]')) return;
  let cmd = mod
    ? {
        z: e.shiftKey ? 'redo' : 'undo',
        y: 'redo',
        d: 'duplicate',
        g: e.shiftKey ? 'ungroup' : 'group',
        0: 'fit',
      }[key]
    : {
        v: 'select',
        t: 'text',
        p: 'path',
        a: 'zone',
        g: 'guides',
        delete: 'delete',
        backspace: 'delete',
      }[key];
  if (cmd) {
    e.preventDefault();
    action(cmd, {}).catch(failure);
    return;
  }
  if (key === 'escape') {
    pickLine = false;
    tool('select');
    selection([]);
    return;
  }
  if (key.startsWith('arrow') && editable().length) {
    e.preventDefault();
    const step = e.shiftKey ? 10 : 1;
    edit(() => {
      for (const it of editable()) {
        if (key === 'arrowleft') it.x -= step;
        if (key === 'arrowright') it.x += step;
        if (key === 'arrowdown') it.y += step;
        if (key === 'arrowup') it.y -= step;
      }
    });
  }
});
const clipboardType = 'application/x-artnow-local-layers';
let copiedItems = [];
function copiesForPaste(items) {
  const groups = new Map(),
    dx = doc.width * 0.015,
    dy = doc.height * 0.015;
  return items.map((e) => {
    const n = { ...copy(e), id: uid(), x: e.x + dx, y: e.y + dy, locked: false };
    delete n.field;
    delete n.referenceId;
    if (n.role === 'background') n.role = 'image';
    if (n.group) {
      if (!groups.has(n.group)) groups.set(n.group, uid());
      n.group = groups.get(n.group);
    }
    return n;
  });
}
for (const kind of ['copy', 'cut'])
  document.addEventListener(kind, (evt) => {
    if (dialog.open || evt.target.matches('input,textarea,select,[contenteditable]')) return;
    const items = kind === 'cut' ? editable() : current();
    if (!items.length) return;
    copiedItems = copy(items);
    evt.preventDefault();
    evt.clipboardData?.setData(clipboardType, JSON.stringify(items));
    evt.clipboardData?.setData('text/plain', items.map((e) => e.text || typeName(e)).join('\\n'));
    if (kind === 'cut') selectionAction('delete');
  });
document.addEventListener('paste', (evt) => {
  if (dialog.open || evt.target.matches('input,textarea,select,[contenteditable]')) return;
  const cb = evt.clipboardData;
  if (!cb) return;
  const layerData = cb.getData(clipboardType),
    sceneText = cb.getData('text/plain') || '',
    svg = cb.getData('image/svg+xml') || (/^\\s*<svg[\\s>]/i.test(sceneText) ? sceneText : '');
  const rasterFile = [...cb.files].find((f) => f.type.startsWith('image/'));
  if (layerData) {
    try {
      const values = JSON.parse(layerData);
      if (
        !Array.isArray(values) ||
        values.length > 5000 ||
        values.some(
          (e) =>
            !e ||
            !['shape', 'text', 'pathText', 'image'].includes(e.type) ||
            ![e.x, e.y, e.w, e.h].every(Number.isFinite)
        )
      )
        return;
      evt.preventDefault();
      const added = copiesForPaste(values);
      edit(() => {
        doc.elements.push(...added);
        s.selection = added.map((e) => e.id);
        s.left = 'layers';
        s.right = 'props';
      });
    } catch (e) {
      failure(e);
    }
  } else if (svg || rasterFile) {
    evt.preventDefault();
    imageFile(rasterFile || new File([svg], '粘贴图.svg', { type: 'image/svg+xml' }), 'image').catch(
      failure
    );
  } else if (
    copiedItems.length &&
    sceneText === copiedItems.map((e) => e.text || typeName(e)).join('\\n')
  ) {
    evt.preventDefault();
    const added = copiesForPaste(copiedItems);
    edit(() => {
      doc.elements.push(...added);
      s.selection = added.map((e) => e.id);
      s.right = 'props';
    });
  } else if (sceneText.trim()) {
    evt.preventDefault();
    pasteDialog();
    dialog.querySelector('textarea').value = sceneText;
  }
});
stage.addEventListener(
  'wheel',
  (e) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      s.zoom = clamp(s.zoom * Math.exp(-e.deltaY * 0.008), 0.2, 8);
      paint();
    }
  },
  { passive: false }
);
let pan = null,
  spaceHeld = false;
window.addEventListener('keydown', (e) => {
  if (e.code === 'Space' && !dialog.open && !e.target.matches('input,textarea,select,button')) {
    e.preventDefault();
    spaceHeld = true;
    stage.style.cursor = 'grab';
  }
});
window.addEventListener('keyup', (e) => {
  if (e.code === 'Space') {
    spaceHeld = false;
    stage.style.cursor = '';
  }
});
stage.addEventListener(
  'pointerdown',
  (e) => {
    if ((!spaceHeld && e.button !== 1) || dialog.open) return;
    e.preventDefault();
    e.stopPropagation();
    pan = { x: e.clientX, y: e.clientY, left: stage.scrollLeft, top: stage.scrollTop, id: e.pointerId };
    stage.setPointerCapture(e.pointerId);
    stage.style.cursor = 'grabbing';
  },
  true
);
stage.addEventListener('pointermove', (e) => {
  if (pan) {
    stage.scrollLeft = pan.left + pan.x - e.clientX;
    stage.scrollTop = pan.top + pan.y - e.clientY;
  }
});
function endPan() {
  pan = null;
  stage.style.cursor = spaceHeld ? 'grab' : '';
}
stage.addEventListener('pointerup', endPan);
stage.addEventListener('pointercancel', endPan);
window.addEventListener('blur', () => {
  spaceHeld = false;
  endPan();
});
icons();
bindGestures({
  container: board,
  getDoc: () => doc,
  getSelection: () => s.selection,
  getTool: () => s.tool,
  setTool: tool,
  select: selection,
  begin,
  changed,
  paint,
  editText,
  notice: message,
});
new ResizeObserver(() => {
  if (deck.length) paint();
}).observe(stage);
async function boot() {
  try {
    let data = await draftIO('get').catch(() => null);
    try {
      const last = JSON.parse(localStorage.getItem(journalKey));
      if (last && (!data || last.draftTime >= (data.draftTime || 0))) data = last;
    } catch {}
    if (data) {
      lastDraftTime = data.draftTime || 0;
      const changedDraft = data.draftDirty;
      const p = unpack(data);
      reset(p.doc, p.deck, p.index, changedDraft ?? true);
      return;
    }
  } catch {
    /* A private browser may not keep drafts. */
  }
  sample();
}
boot().catch(failure);
