import { migrateStorage } from './storage-upgrade.js';
import { copy, uid, clamp, number } from './artwork.js';
const editableKeys = [
  'width',
  'height',
  'mode',
  'fields',
  'paper',
  'ink',
  'accent',
  'visualStyle',
  'styleSource',
  'composition',
  'imageEffect',
  'effectFocus',
  'editorialFocus',
  'customPalette',
  'elements',
  'meta',
  'background',
  'reference',
  'referenceImage',
  'zones',
  'grid',
  'seed',
  'fontPair',
  'spacing',
  'video',
  'fonts',
];
export const emptyFields = () => ({
  title: '',
  zh: '',
  brand: '',
  brandEn: '',
  note: '',
  date: '',
  contact: '',
  works: '',
});
export function blankDoc(values = {}) {
  return Object.assign(
    {
      id: uid(),
      version: 0,
      name: '未命名海报',
      width: 1920,
      height: 1080,
      mode: 'portfolio',
      fields: emptyFields(),
      paper: '#F5F3EE',
      ink: '#191B17',
      accent: '#224AC8',
      visualStyle: null,
      grid: { locked: false, columns: 8, margin: 64, gutter: 12 },
      zones: [],
      elements: [],
      meta: { strategy: '空白画布', columns: 6, rows: 4 },
      background: null,
      reference: null,
      referenceImage: null,
      seed: 0,
      fontPair: 'auto',
      spacing: 0,
      fonts: [],
    },
    values
  );
}
export function snapshot(doc) {
  return copy(
    Object.fromEntries(editableKeys.filter((k) => doc[k] !== undefined).map((k) => [k, doc[k]]))
  );
}
export function replaceSnapshot(doc, entry) {
  for (const k of editableKeys) delete doc[k];
  Object.assign(doc, blankParts(entry));
}
function blankParts(p) {
  const result = blankDoc(p);
  return Object.fromEntries(editableKeys.filter((k) => k in result).map((k) => [k, result[k]]));
}
function validPart(p) {
  if (
    !p ||
    typeof p !== 'object' ||
    !Number.isFinite(p.width) ||
    !Number.isFinite(p.height) ||
    p.width < 1 ||
    p.height < 1 ||
    p.width > 8192 ||
    p.height > 8192 ||
    !Array.isArray(p.elements)
  )
    throw new Error('这个文件没有可读的海报画板。');
  const els = p.elements;
  if (
    els.length > 5000 ||
    els.some(
      (e) =>
        !e ||
        !['text', 'shape', 'image', 'pathText'].includes(e.type) ||
        ![e.x, e.y, e.w, e.h].every(Number.isFinite)
    )
  )
    throw new Error('图层格式无法读取。');
  const ids = new Set();
  for (const e of els) {
    if (typeof e.id !== 'string' || !e.id || ids.has(e.id)) e.id = uid();
    ids.add(e.id);
  }
  p.fields = { ...emptyFields(), ...p.fields };
  p.grid = { locked: false, columns: 8, margin: 64, gutter: 12, ...p.grid };
  p.zones = Array.isArray(p.zones) ? p.zones : [];
  p.fonts = Array.isArray(p.fonts) ? p.fonts : [];
  return p;
}
export function pack(doc, deck, index) {
  const out = {
    ...doc,
    format: 'artnow-local-studio',
    formatVersion: 1,
    candidates: deck,
    activeCandidate: index,
  };
  const media = [],
    seen = new Map();
  const reduced = JSON.parse(
    JSON.stringify(out, (_, v) => {
      if (typeof v !== 'string' || v.length < 100 || !/^data:[^,]{1,120},/i.test(v)) return v;
      if (!seen.has(v)) {
        seen.set(v, media.length);
        media.push(v);
      }
      return { localMediaIndex: seen.get(v) };
    })
  );
  return { ...reduced, media };
}
export function unpack(source) {
  const media = source.media || [];
  const data = JSON.parse(
    JSON.stringify(source, (k, v) => (k === 'media' && v === media ? undefined : v)),
    (_, v) => {
      if (
        v &&
        typeof v === 'object' &&
        Object.keys(v).length === 1 &&
        Number.isInteger(v.localMediaIndex)
      )
        return media[v.localMediaIndex] || '';
      return v;
    }
  );
  const entries = Array.isArray(data.candidates)
    ? data.candidates.map((p) => snapshot(validPart(p)))
    : [];
  const index = clamp(Math.floor(number(data.activeCandidate)), 0, Math.max(0, entries.length - 1));
  delete data.draftDirty;
  delete data.draftTime;
  delete data.candidates;
  delete data.activeCandidate;
  delete data.media;
  delete data.format;
  delete data.formatVersion;
  const doc = blankDoc(validPart(data));
  if (!entries.length) entries.push(snapshot(doc));
  else entries[index] = snapshot(doc);
  return { doc, deck: entries, index };
}
let dbPromise;
function drafts() {
  if (!dbPromise)
    dbPromise = migrateStorage('artnow-studio-drafts', 'drafts').then(() => new Promise((resolve, reject) => {
      const req = indexedDB.open('artnow-studio-drafts', 1);
      req.onupgradeneeded = () => req.result.createObjectStore('drafts');
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    }));
  return dbPromise;
}
export async function draftIO(action, value) {
  const db = await drafts();
  return new Promise((resolve, reject) => {
    const t = db.transaction('drafts', action === 'get' ? 'readonly' : 'readwrite'),
      s = t.objectStore('drafts');
    const r = action === 'get' ? s.get('active') : s.put(value, 'active');
    t.oncomplete = () => resolve(r.result);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  });
}
export async function request(path, method = 'GET', data) {
  const r = await fetch(path, {
    method,
    headers: data ? { 'Content-Type': 'application/json' } : {},
    body: data === undefined ? undefined : JSON.stringify(data),
  });
  const result = await r.json();
  if (!r.ok) {
    const error = new Error(result.error || result.message || '本地服务请求失败');
    error.status = r.status;
    throw error;
  }
  return result;
}
