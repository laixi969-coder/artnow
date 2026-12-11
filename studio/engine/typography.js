const SANS = '"Helvetica Neue", Arial, "PingFang SC", "Noto Sans CJK SC", sans-serif';
const DISPLAY = '"Arial Black", "Helvetica Neue", Arial, "PingFang SC", sans-serif';
const SERIF = 'Georgia, "Songti SC", "Noto Serif CJK SC", serif';
const MONO = '"Courier New", "PingFang SC", monospace';
const CJK = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u;
const LATIN = /[\p{Script=Latin}\p{Number}]/u;
const CLOSING = /^[，。！？；：、）】》」』〉…％,.!?:;%)]/u;
const tokenPattern = /[\p{Script=Latin}\p{M}\p{N}]+(?:['’._/@+#%&-][\p{Script=Latin}\p{M}\p{N}]+)*|[ \t]+|\P{Mark}\p{Mark}*|\p{Mark}+/gu;
let context;
const metrics = new Map();

export function families(pair, style = 'sans') {
  if (pair && typeof pair === 'object') {
    return {display: pair.display || pair.en || pair.body || DISPLAY, body: pair.body || pair.en || SANS,
      zh: pair.zh || pair.body || SANS, mono: pair.mono || MONO};
  }
  const name = String(pair || 'auto');
  const serif = /serif|editorial|literary|serif-mix|衬线|编辑|文学|宋/i.test(name) || (name === 'auto' && style === 'serif');
  const mono = /mono|等宽|打字/i.test(name);
  if (mono) return {display: MONO, body: MONO, zh: SANS, mono: MONO};
  return {display: serif ? SERIF : DISPLAY, body: SANS, zh: serif ? SERIF : SANS, mono: MONO};
}

function estimateWidth(text, weight) {
  let total = 0;
  for (const ch of text) {
    if (/\p{Mark}/u.test(ch)) continue;
    if (CJK.test(ch) || /[\p{Extended_Pictographic}，。！？、：《》【】（）「」]/u.test(ch)) total += 1;
    else if (/\s/u.test(ch)) total += .29;
    else if (/[ilI!|.,:;'’]/.test(ch)) total += .29;
    else if (/[mwMW@%&]/.test(ch)) total += .88;
    else if (/[A-Z]/.test(ch)) total += .68;
    else if (LATIN.test(ch)) total += .55;
    else total += .51;
  }
  return total * (weight >= 700 ? 1.035 : 1);
}

function advance(text, family, weight) {
  const key = family + '|' + weight + '|' + text;
  if (metrics.has(key)) return metrics.get(key);
  if (context === undefined) {
    try { context = globalThis.document?.createElement('canvas').getContext('2d') || null; }
    catch { context = null; }
  }
  let width;
  if (context) {
    context.font = weight + ' 100px ' + family;
    width = context.measureText(text).width / 100;
  }
  if (!Number.isFinite(width) || (text && width <= 0)) width = estimateWidth(text, weight);
  if (metrics.size >= 12000) metrics.clear();
  metrics.set(key, width);
  return width;
}

function titleBreak(text) {
  if (text.includes('\n')) return text;
  const words = text.trim().split(/\s+/u);
  if (words.length >= 2 && words.length <= 8) {
    let pivot = 1, error = Infinity;
    for (let i = 1; i < words.length; i++) {
      const delta = Math.abs(words.slice(0,i).join(' ').length - words.slice(i).join(' ').length);
      if (delta < error) { pivot = i; error = delta; }
    }
    return words.slice(0,pivot).join(' ') + '\n' + words.slice(pivot).join(' ');
  }
  const chars = [...text];
  if (chars.length >= 4 && chars.length <= 12 && chars.every(ch => CJK.test(ch))) {
    const mid = Math.ceil(chars.length / 2);
    return chars.slice(0, mid).join('') + '\n' + chars.slice(mid).join('');
  }
  return text;
}

function linesOf(text, available, font, weight, breakWords) {
  const result = [];
  for (const paragraph of text.split('\n')) {
    let line = '', pending = '';
    const tokens=[];
    for (const raw of paragraph.match(tokenPattern) || []) {
      if(!breakWords || raw.length<2 || !LATIN.test(raw) || advance(raw,font,weight)<=available) {tokens.push(raw);continue;}
      let chunk='';
      for(const ch of raw) {
        if(chunk && advance(chunk+ch,font,weight)>available) {tokens.push(chunk);chunk='';}
        chunk+=ch;
      }
      if(chunk) tokens.push(chunk);
    }
    for (const token of tokens) {
      if (/^[ \t]+$/.test(token)) { pending = token; continue; }
      const candidate = line + (line ? pending : '') + token;
      if (line && advance(candidate, font, weight) > available) {
        const tail = CLOSING.test(token) && line.match(/(?:[\p{Script=Latin}\p{M}\p{N}]+|[^\s])$/u);
        const previous = tail && line.slice(0,-tail[0].length).trimEnd();
        if (previous && advance(tail[0]+token,font,weight) <= available) {
          result.push(previous);
          line = tail[0]+token;
        } else {
          result.push(line.trimEnd());
          line = token;
        }
      } else {
        line = candidate;
      }
      pending = '';
    }
    result.push(line.trimEnd());
  }
  return result;
}

export function fitText(value, rect, spec) {
  const text = String(value ?? '').replace(/\r\n?/g, '\n').trim();
  if (!text || rect.w <= 0 || rect.h <= 0) return null;
  const font = spec.family, weight = spec.weight || 400, lh = spec.lineHeight || 1.18;
  const prepared = spec.split ? titleBreak(text) : text;
  function at(size) {
    const lines = linesOf(prepared, rect.w / (size * 1.016), font, weight,spec.breakWords);
    if (lines.length > spec.lines) return null;
    const w = Math.max(...lines.map(s => advance(s,font,weight))) * size * 1.016;
    const h = size * (1.085 + (lines.length - 1) * lh);
    return w <= rect.w + .001 && h <= rect.h + .001 ? {size, lines, w, h} : null;
  }
  const hi = Math.min(spec.max, rect.h / 1.085);
  const lo = Math.max(.75, spec.min);
  if (hi + .001 < lo) return null;
  let best = at(hi);
  if (!best) {
    best = at(lo);
    if (!best) return null;
    let left = lo, right = hi;
    for (let i=0;i<7;i++) {
      const mid = (left + right) / 2, fit = at(mid);
      if (fit) { best = fit; left = mid; } else right = mid;
    }
  }
  const {size, lines, w, h} = best;
  const align = spec.align || 'left', valign = spec.valign || 'top';
  return {x: rect.x + (align === 'center' ? (rect.w - w)/2 : align === 'right' ? rect.w-w : 0),
    y: rect.y + (valign === 'center' ? (rect.h-h)/2 : valign === 'bottom' ? rect.h-h : 0),
    w, h, text: lines.join('\n'), sourceText: text, fontSize: size, fontFamily: font, fontWeight: weight, lineHeight: lh, align};
}

export function fieldList(fields = {}) {
  const src = fields && typeof fields === 'object' ? fields : {};
  const keys = ['title','zh','brand','brandEn','note','date','contact','works'];
  const list = [];
  const add = (key, role, value) => {
    if (value != null && String(value).trim()) list.push({key, role, text: String(value).replace(/\r\n?/g,'\n').trim()});
  };
  keys.forEach(key => add(key,key,src[key]));
  const extra = Array.isArray(src.extra) ? src.extra : Array.isArray(src.extras) ? src.extras : [];
  extra.forEach((v,i) => { if (v) add('extra-'+i, String(v.role || 'note'), v.text ?? v.value); });
  return list;
}

export function isChinese(text) { return CJK.test(text || ''); }
export function keyText(text) { return String(text ?? '').normalize('NFC').replace(/\s+/gu,''); }
export function relation(role = '') {
  if (/^(?:date|dates|time|event[-_ ]?date|日期|时间)$/i.test(role)) return 'date';
  if (/^(?:venue|venues|location|place|event[-_ ]?venue|地址|地点|场馆)$/i.test(role)) return 'venue';
  if (/^(?:event|session|programme|场次)$/i.test(role)) return 'event';
  return null;
}
