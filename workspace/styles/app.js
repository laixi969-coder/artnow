import { chosenColors } from './palette.js';
import { cards, defaultBrief } from './cards.js';
import { compositionOptions } from './directions.js';
import { renderStyle } from './render.js';
export function mountComposer(root, hooks) {
  const el = (id) => root.getElementById(id),
    fields = ['title', 'zh', 'brand', 'note', 'date'];
  const params = new URLSearchParams(location.search);
  let style = Object.hasOwn(cards, params.get('style')) ? params.get('style') : 'editorial';
  let generation = 0,
    current = null,
    upload = null,
    additional = [],
    projectName = '',
    sourceProject = null;
  let sourceLayout,
    sourceGroups,
    colors = {},
    textColor = null;
  const composition = el('composition');
  for (const [value, label] of compositionOptions) composition.add(new Option(label, value));
  composition.onchange = generate;
  const colorKeys = ['paper', 'ink', 'accent'];
  for (const key of colorKeys) {
    el('style-' + key).addEventListener('input', (event) => {
      colors[key] = event.target.value.toUpperCase();
      if (key === 'ink') textColor = { mode: 'custom', hex: colors.ink, alpha: textColor?.alpha ?? 1 };
      generate();
    });
  }
  el('palette-reset').onclick = () => {
    colors = {};
    textColor = null;
    generate();
  };
  const form = el('brief'),
    proof = root.querySelector('.proof');
  function fill(brief) {
    for (const field of fields) el(field).value = brief.fields[field] || '';
    el('width').value = brief.width || 1080;
    el('height').value = brief.height || 1440;
    additional = brief.fields.extras || [];
    projectName = brief.name || '';
  }
  function message(value, error = false) {
    el('status').textContent = value;
    el('status').dataset.error = String(error);
  }
  function actions(enabled) {
    for (const id of ['open', 'project', 'png']) el(id).disabled = !enabled;
  }
  function readBrief() {
    const f = Object.fromEntries(fields.map((field) => [field, el(field).value]));
    f.extras = additional;
    return {
      fields: f,
      name: f.zh || projectName || f.title,
      width: Number(el('width').value),
      height: Number(el('height').value),
    };
  }
  async function generate() {
    const version = ++generation,
      card = cards[style],
      brief = readBrief();
    current = null;
    for (const key of colorKeys) el('style-' + key).value = colors[key] || card[key];
    el('style-accent').closest('label').hidden = style === 'editorial';
    actions(false);
    proof.setAttribute('aria-busy', 'true');
    message('正在排版');
    el('style-name').textContent = card.name;
    el('direction').textContent = card.rule || '';
    for (const button of el('styles').children)
      button.setAttribute('aria-pressed', String(button.dataset.id === style));
    try {
      const asset = el('asset').value;
      if (asset === 'upload' && !upload) throw Error('请先选择一张图片。');
      const result = await renderStyle({
        style,
        brief,
        colors,
        textColor,
        sourceGroups,
        composition: composition.value,
        draw: sourceLayout?.styleId === style ? sourceLayout.styleDraw || 0 : 0,
        effect: el('image-effect').value, focus: el('effect-focus').value,
        asset: asset === 'upload' ? upload : asset === 'sample' ? 'sample' : null,
      });
      if (version !== generation) return;
      current = result;
      current.preview.setAttribute('aria-label', result.name + '，' + card.name);
      hooks.preview(current.preview, el('stage'));
      actions(true);
      message(brief.width + ' × ' + brief.height);
    } catch (e) {
      if (version === generation) {
        message(e.message, true);
        hooks.clear();
        el('stage').replaceChildren();
      }
    } finally {
      if (version === generation) proof.setAttribute('aria-busy', 'false');
    }
  }
  for (const [id, card] of Object.entries(cards)) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'choice';
    button.dataset.id = id;
    const thumb = new Image();
    thumb.src = '/styles/previews/' + id + '.jpg';
    thumb.alt = '';
    const caption = document.createElement('span');
    caption.textContent = card.name;
    button.append(thumb, caption);
    button.addEventListener('click', () => {
      style = id;

      generate();
    });
    el('styles').append(button);
  }
  el('styles').addEventListener('keydown', (e) => {
    if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(e.key)) return;
    const buttons = Array.from(el('styles').children),
      index = buttons.indexOf(e.target);
    if (index < 0) return;
    e.preventDefault();
    const next =
      e.key === 'Home'
        ? 0
        : e.key === 'End'
          ? buttons.length - 1
          : (index + (e.key === 'ArrowRight' ? 1 : -1) + buttons.length) % buttons.length;
    buttons[next].focus();
    buttons[next].click();
  });
  form.addEventListener('input', () => {
    generation++;
    current = null;
    actions(false);
    proof.setAttribute('aria-busy', 'false');
    message('内容已修改');
  });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    generate();
  });
  el('image-effect').onchange = () => {
    el('focus-row').hidden = el('image-effect').value !== 'diffusion';
    generate();
  };
  el('effect-focus').onchange = generate;
  el('asset').onchange = () => {
    el('photo').hidden = el('asset').value !== 'upload';
    if (el('asset').value !== 'upload' || upload) generate();
    else message('请选择图片');
  };
  function asData(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    });
  }
  el('photo').onchange = async () => {
    const file = el('photo').files[0];
    if (!file) return;
    try {
      upload = await asData(file);
      generate();
    } catch {
      message('图片无法读取。', true);
    }
  };
  function fromPage(page) {
    const copy = { ...page.copy },
      groups = page.design?.groups || [];
    const refs = groups
      .filter((g) => g.referenceText)
      .map((g) => ({
        role: g.referenceText.role,
        text:
          g.items
            .filter((i) => i.kind === 'text' && !i.hidden)
            .map((i) => i.value)
            .join('\n') || g.referenceText.text,
      }));
    if (refs.length) {
      let seenTitle = false;
      const content = { title: [], zh: [], brand: [], date: [], note: [] };
      for (const row of refs) {
        const key =
          row.role === 'title'
            ? 'title'
            : row.role === 'translation'
              ? 'zh'
              : row.role === 'date'
                ? 'date'
                : seenTitle
                  ? 'note'
                  : 'brand';
        if (key === 'title') seenTitle = true;
        content[key].push(row.text);
      }
      for (const key of fields) if (content[key].length) copy[key] = content[key].join('\n');
    }
    fill({
      fields: copy,
      width: page.width,
      height: page.height,
      name: sourceProject?.title || copy.zh || copy.title,
    });
  }
  function importedPage() {
    return sourceProject.series?.length
      ? sourceProject.series[Number(el('source-page').value)]
      : sourceProject.page;
  }
  el('import').onclick = () => el('project-input').click();
  el('project-input').onchange = async () => {
    const file = el('project-input').files[0];
    if (!file) return;
    try {
      const doc = JSON.parse(await file.text());
      if (doc.format !== 'pianke-studio' || !doc.page?.copy)
        throw Error('请选择工作台导出的 .pianke.json 工程。');
      sourceProject = doc;
      const pages = doc.series?.length ? doc.series : [doc.page],
        selector = el('source-page');
      selector.replaceChildren();
      pages.forEach((p, i) =>
        selector.add(new Option(i + 1 + ' · ' + (p.design?.label || '画板'), String(i))),
      );
      selector.value = String(Math.max(0, Math.min(pages.length - 1, doc.seriesIndex ?? 0)));
      el('source-pages').hidden = false;
      fromPage(importedPage());
      await generate();
    } catch (e) {
      message(e.message, true);
    }
    el('project-input').value = '';
  };
  el('source-page').onchange = () => {
    fromPage(importedPage());
    generate();
  };
  function download(blob, filename) {
    const url = URL.createObjectURL(blob),
      link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }
  el('png').onclick = () => {
    if (current) {
      const result = current;
      result.preview.toBlob((blob) => {
        if (blob) download(blob, result.project.title + '.png');
      }, 'image/png');
    }
  };
  el('project').onclick = () => {
    if (current)
      download(
        new Blob([JSON.stringify(current.project)], { type: 'application/json' }),
        current.project.title + '.pianke.json',
      );
  };
  async function openInEditor(project, button) {
    button.disabled = true;
    try {
      message('正在应用风格');
      await hooks.apply(project.page);
    } catch (e) {
      button.disabled = false;
      message(e.message || '应用失败，请重试。', true);
    }
  }
  el('open').onclick = () => {
    if (current) openInEditor(current.project, el('open'));
  };
  el('source-open').onclick = () => {
    const page = importedPage(),
      project = { ...sourceProject, page: { ...page }, series: [], seriesIndex: -1, favorites: [] };
    if (project.page.image) delete project.page.photoId;
    project.title = (
      sourceProject.series?.length
        ? sourceProject.title + ' · ' + (page.design?.label || '画板')
        : sourceProject.title
    ).slice(0, 40);
    openInEditor(project, el('source-open'));
  };
  return {
    start(page, requestedStyle) {
      el('image-effect').value = page?.design?.stats?.imageEffect || 'none';
      el('effect-focus').value = page?.design?.stats?.effectFocus || 'auto';
      el('focus-row').hidden = el('image-effect').value !== 'diffusion';
      sourceLayout = page?.design?.signature;
      composition.value = compositionOptions.some(([id]) => id === sourceLayout?.styleComposition)
        ? sourceLayout.styleComposition : 'native';
      sourceGroups = sourceLayout?.styleId ? page.design.groups : null;
      colors = chosenColors(page);
      textColor =
        page?.design?.stats?.styleGlobalInk || (!sourceLayout?.styleId && colors.ink)
          ? page.color
          : null;
      root.querySelector('.palette-options').open = false;
      sourceProject = null;
      el('source-pages').hidden = true;
      el('source-open').disabled = false;
      if (page) {
        fromPage(page);
        const stats = page.design?.stats || {};
        const initial = Object.hasOwn(stats, 'styleSource')
          ? stats.styleSource
          : page.blank ? 'sample' : page.image || 'sample';
        upload = initial && initial !== 'sample' ? initial : null;
        el('asset').value = upload ? 'upload' : initial === 'sample' ? 'sample' : 'none';
        style = Object.keys(cards).find((id) => 'visual-' + id === stats.archetype) || style;
      } else {
        fill(defaultBrief);
        upload = null;
        el('asset').value = 'sample';
      }
      if (Object.hasOwn(cards, requestedStyle)) style = requestedStyle;
      el('photo').hidden = el('asset').value !== 'upload';
      el('photo').value = '';
      generate();
    },
    cancel() {
      generation++;
      current = null;
    },
  };
}
