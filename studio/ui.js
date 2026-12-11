import { html } from './artwork.js';

const paths = {
  plus: 'M12 4v16M4 12h16',
  folder: 'M3 6h6l2 2h10v11H3z',
  save: 'M4 3h13l3 3v15H4z M8 3v6h8V3 M8 21v-8h8v8',
  download: 'M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4',
  pointer: 'm5 3 14 9-7 1-3 7z',
  text: 'M4 5h16M12 5v15M8 20h8',
  shapes: 'M3 3h12v12H3z M10 16a6 6 0 1 0 6-6',
  image: 'M3 4h18v16H3z M3 16l5-5 4 4 3-3 6 5 M15 8h.01',
  pen: 'm3 21 3-8L16 3l5 5-10 10z M6 13l5 5 M14 5l5 5',
  zone: 'M3 8V3h5m8 0h5v5m0 8v5h-5m-8 0H3v-5 M7 17 17 7',
  grid: 'M3 3h18v18H3z M9 3v18m6-18v18M3 9h18M3 15h18',
  undo: 'M8 5 3 10l5 5M3 10h11a6 6 0 0 1 6 6',
  redo: 'm16 5 5 5-5 5m5-5H10a6 6 0 0 0-6 6',
  cards: 'M4 7 15 3l4 12-11 4z M10 10h10v11H10z',
  fit: 'M3 9V4h5m8 0h5v5m0 6v5h-5m-8 0H3v-5',
  keys: 'M2 6h20v12H2z M6 10h1m3 0h1m3 0h1m3 0h1M7 14h10',
  close: 'm5 5 14 14M19 5 5 19',
  eye: 'M2 12q10-14 20 0-10 14-20 0z M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  off: 'M3 3l18 18M2 12q3-5 7-6m5 0q5 1 8 6a22 22 0 0 1-4 4m-5 2q-6 1-11-6',
  lock: 'M5 10h14v11H5z M8 10V7a4 4 0 1 1 8 0v3',
  unlock: 'M5 10h14v11H5z M8 10V7a4 4 0 0 1 7-3',
  up: 'm5 15 7-7 7 7',
  down: 'm5 9 7 7 7-7',
  copy: 'M8 8h12v13H8z M16 8V3H3v13h5',
  trash: 'M3 6h18M8 6V3h8v3M6 6l1 15h10l1-15',
  check: 'm4 13 5 5L20 6',
  rect: 'M4 4h16v16H4z',
  circle: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0',
  line: 'M4 12h16',
  star: 'M12 2q1 9 10 10-9 1-10 10-1-9-10-10 9-1 10-10z',
  play: 'm7 3 13 9-13 9z',
  type: 'M3 19 10 4l7 15M6 14h8',
  layers: 'M2 9l10-6 10 6-10 6z M3 14l9 5 9-5',
  group: 'M3 3h15v15H3z M7 21h14V7',
  align: 'M3 3v18M6 6h14M6 12h8M6 18h12',
};
export function icon(name) {
  return (
    '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="' +
    (paths[name] || paths.rect) +
    '"/></svg>'
  );
}
export function icons(root = document) {
  for (const i of root.querySelectorAll('i[data-i]')) {
    if (!i.firstChild) i.innerHTML = icon(i.dataset.i);
  }
}
export function button(action, label, glyph = '', cls = 'small-button', data = '') {
  return (
    '<button type="button" class="' +
    cls +
    '" data-action="' +
    action +
    '" ' +
    data +
    '>' +
    (glyph ? icon(glyph) : '') +
    html(label) +
    '</button>'
  );
}
export function section(title, body, extra = '') {
  return (
    '<section class="section"><h3><span>' +
    html(title) +
    '</span>' +
    extra +
    '</h3>' +
    body +
    '</section>'
  );
}
export function input(
  label,
  key,
  value,
  {
    type = 'text',
    min = '',
    max = '',
    step = '',
    options = null,
    multiline = false,
    placeholder = '',
  } = {}
) {
  const head = '<label class="field"><span>' + html(label) + '</span>';
  const attr =
    ' data-key="' +
    html(key) +
    '" aria-label="' +
    html(label) +
    '" placeholder="' +
    html(placeholder) +
    '"';
  if (options)
    return (
      head +
      '<select' +
      attr +
      '>' +
      options
        .map(
          ([v, t]) =>
            '<option value="' +
            html(v) +
            '" ' +
            (String(v) === String(value) ? 'selected' : '') +
            '>' +
            html(t) +
            '</option>'
        )
        .join('') +
      '</select></label>'
    );
  if (multiline) return head + '<textarea rows="2"' + attr + '>' + html(value) + '</textarea></label>';
  return (
    head +
    '<input type="' +
    type +
    '"' +
    attr +
    ' value="' +
    html(value) +
    '"' +
    (min !== '' ? ' min="' + min + '"' : '') +
    (max !== '' ? ' max="' + max + '"' : '') +
    (step !== '' ? ' step="' + step + '"' : '') +
    '></label>'
  );
}
export const fieldNames = {
  title: '英文主标题',
  zh: '中文标题',
  brand: '品牌 / 作者',
  brandEn: '英文署名',
  note: '说明',
  date: '日期 / 年份',
  contact: '联系信息',
  works: '作品 / 项目',
};
export const fieldKeys = Object.keys(fieldNames);
export const formats = [
  ['1920x1080', '横屏 16∶9 · 1920 × 1080'],
  ['1080x1440', '竖版 3∶4 · 1080 × 1440'],
  ['1080x1080', '方形 1∶1 · 1080 × 1080'],
  ['1080x1920', '竖屏 9∶16 · 1080 × 1920'],
  ['1440x1080', '横版 4∶3 · 1440 × 1080'],
  ['1620x1080', '横版 3∶2 · 1620 × 1080'],
  ['1080x1620', '竖版 2∶3 · 1080 × 1620'],
  ['1350x1080', '横版 5∶4 · 1350 × 1080'],
  ['1080x1350', '竖版 4∶5 · 1080 × 1350'],
  ['2520x1080', '宽屏 21∶9 · 2520 × 1080'],
];
export const modes = { portfolio: '作品集', blank: '空白画布', reference: '参考复排' };
export const familyOptions = [
  ['auto', '随构图匹配'],
  ['condensed', '窄体黑体'],
  ['editorial', '衬线书刊'],
  ['grotesk', '中性无衬线'],
  ['mono', '等宽档案'],
];
export const typeName = (e) =>
  e.label ||
  (e.type === 'text'
    ? e.text || '文字'
    : e.type === 'pathText'
      ? e.text || '路径文字'
      : e.type === 'image'
        ? e.role === 'background'
          ? '图片底板'
          : '图片'
        : {
            rect: '矩形',
            circle: '圆形',
            line: '线',
            star: '四角星',
            cross: '加号',
            plate: '图片占位框',
          }[e.shape] || '图形');
export const typeIcon = (e) =>
  e.type === 'text'
    ? 'text'
    : e.type === 'pathText'
      ? 'pen'
      : e.type === 'image'
        ? 'image'
        : e.shape || 'rect';

// Keep an inspector control under the pointer when editing another field commits on blur.
export function syncPanel(parent, markup) {
  const next = document.createElement('template');
  next.innerHTML = markup;
  function updateChildren(current, incoming) {
    let target = current.firstChild;
    for (const entry of [...incoming.childNodes]) {
      if (!target) {
        current.append(entry.cloneNode(true));
        continue;
      }
      const following = target.nextSibling;
      const same =
        target.nodeName === entry.nodeName &&
        (entry.nodeType !== Node.ELEMENT_NODE ||
          ['data-action', 'data-key', 'data-id', 'data-index'].every(
            (k) => target.getAttribute(k) === entry.getAttribute(k)
          ));
      if (!same) {
        target.replaceWith(entry.cloneNode(true));
        target = following;
        continue;
      }
      if (entry.nodeType === Node.TEXT_NODE) {
        if (target.data !== entry.data) target.data = entry.data;
      } else if (entry.nodeType === Node.ELEMENT_NODE) {
        if (entry.tagName.toLowerCase() === 'svg') {
          if (!target.isEqualNode(entry)) target.replaceWith(entry.cloneNode(true));
        } else {
          for (const a of [...target.attributes])
            if (!entry.hasAttribute(a.name) && !(target.tagName === 'DETAILS' && a.name === 'open'))
              target.removeAttribute(a.name);
          for (const a of entry.attributes)
            if (target.getAttribute(a.name) !== a.value) target.setAttribute(a.name, a.value);
          updateChildren(target, entry);
          if (/^(INPUT|SELECT|TEXTAREA)$/.test(target.tagName)) {
            if (target.value !== entry.value) target.value = entry.value;
            if (target.type === 'checkbox') target.checked = entry.checked;
          }
        }
      }
      target = following;
    }
    while (target) {
      const next = target.nextSibling;
      target.remove();
      target = next;
    }
  }
  updateChildren(parent, next.content);
}
