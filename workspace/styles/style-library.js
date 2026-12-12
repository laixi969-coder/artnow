import { cards } from './cards.js';
import { compositionOptions } from './directions.js';
import { analyzeReference, library, mix, palette } from './reference-style.js';

const names = Object.fromEntries(compositionOptions);
const quiet = { catalog: '左侧', cover: '顶部', detail: '底部' };

export function mountLibrary(root, { read, apply }) {
  const el = (id) => root.getElementById(id);
  const panel = el('style-library'),
    toggle = el('style-library-toggle'),
    source = el('mix-source');
  const status = (text) => (el('library-status').textContent = text);
  let store,
    reference,
    session = 0,
    request = 0;
  for (const [key, card] of Object.entries(cards)) source.add(new Option(card.name, key));
  function paintPresets() {
    const list = el('presets');
    list.replaceChildren();
    for (const preset of store.read()) {
      const row = document.createElement('div');
      row.className = 'preset-row';
      const use = document.createElement('button'),
        remove = document.createElement('button');
      use.type = remove.type = 'button';
      for (const color of Object.values(palette(preset.colors))) {
        const swatch = document.createElement('i');
        swatch.style.backgroundColor = color;
        use.append(swatch);
      }
      use.append(preset.name);
      use.title = cards[preset.style].name + ' · ' + names[preset.composition];
      use.onclick = () => apply(preset);
      remove.textContent = '删除';
      remove.setAttribute('aria-label', '删除风格 ' + preset.name);
      remove.onclick = () => {
        if (!confirm('删除风格「' + preset.name + '」？已保存的作品不受影响。')) return;
        try {
          store.remove(preset.name);
          paintPresets();
          status('已删除风格。');
        } catch {
          status('无法删除，请检查浏览器存储。');
        }
      };
      row.append(use, remove);
      list.append(row);
    }
  }
  toggle.onclick = async () => {
    panel.hidden = !panel.hidden;
    toggle.setAttribute('aria-expanded', String(!panel.hidden));
    if (panel.hidden || store) return;
    const ticket = session;
    try {
      const res = await fetch('/v1/me', { cache: 'no-store' });
      const me = await res.json();
      if (ticket !== session) return;
      if (!res.ok || !me.id) throw Error();
      store = library(me.id);
      paintPresets();
      el('preset-save').disabled = false;
    } catch {
      if (ticket === session) status('无法读取本机风格库，仍可学习参考图。');
    }
  };
  el('preset-save').onclick = () => {
    const name = el('preset-name').value.trim();
    if (!name) {
      status('请先输入风格名称。');
      el('preset-name').focus();
      return;
    }
    try {
      store.save({ ...read(), name });
      paintPresets();
      el('preset-name').value = '';
      status('已保存「' + name + '」，仅在本机当前浏览器及账号下可用。');
    } catch (err) {
      status(err instanceof DOMException ? '无法保存，请检查浏览器存储。' : err.message);
    }
  };
  const file = el('style-reference');
  el('reference-pick').onclick = () => file.click();
  function clearReference() {
    reference = null;
    el('reference-details').hidden = true;
    source.querySelector('option[value=reference]')?.remove();
  }
  file.onchange = async () => {
    const image = file.files[0];
    file.value = '';
    if (!image) return;
    const ticket = ++request;
    clearReference();
    status('正在分析参考图…');
    try {
      const result = await analyzeReference(image);
      if (ticket !== request) return;
      reference = result;
      el('reference-swatches').replaceChildren(
        ...Object.entries(result.colors).map(([key, color]) => {
          const swatch = document.createElement('span');
          swatch.title = { paper: '底色', ink: '文字色', accent: '强调色' }[key] + ' ' + color;
          swatch.style.backgroundColor = color;
          return swatch;
        }),
      );
      el('reference-report').textContent =
        quiet[result.composition] +
        '细节较少，推荐' +
        names[result.composition] +
        ' · ' +
        cards[result.style].name;
      el('reference-details').hidden = false;
      source.add(new Option('参考图配色', 'reference'));
      source.value = 'reference';
      status('已提取三色。应用到样稿时保留原文案和自有图片。');
    } catch (e) {
      if (ticket === request)
        status(e instanceof DOMException ? '图片无法读取，请重新选择。' : e.message);
    }
  };
  el('reference-palette').onclick = () => apply({ colors: reference.colors });
  el('reference-apply').onclick = () => apply({ ...reference, draw: 0 });
  const ratio = el('mix-ratio');
  ratio.oninput = () => (el('mix-percent').textContent = ratio.value + '%');
  el('mix-apply').onclick = () => {
    const target = source.value === 'reference' ? reference.colors : cards[source.value];
    apply({ colors: mix(read().colors, target, Number(ratio.value) / 100) });
  };
  return function reset() {
    session++;
    request++;
    panel.hidden = true;
    toggle.setAttribute('aria-expanded', 'false');
    store = null;
    el('presets').replaceChildren();
    el('preset-name').value = '';
    el('preset-save').disabled = true;
    clearReference();
    status('风格仅保存在当前浏览器和账号下。');
  };
}
