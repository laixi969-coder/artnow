import { sourceFor } from './design-lines.js';
import { resolve, exclusions, manuscript, report } from './design-reports.js';
import { font } from './editable-type.js';

const api = '/v1/copy/design';
const element = (tag, text) => {
  const node = document.createElement(tag);
  if (text != null) node.textContent = text;
  return node;
};
export function outputBlock(block) {
  const section = element('div');
  section.append(element('h3', block.title));
  if (block.rows) {
    section.className = 'review-table';
    const table = element('table');
    for (const [index, row] of [block.headers, ...block.rows].entries()) {
      const tr = table.insertRow();
      for (const value of row) tr.append(element(index ? 'td' : 'th', value));
    }
    section.append(table);
  } else section.append(element('p', block.text));
  return section;
}

// One local inference, even with several states. The contact sheet is never a project asset.
async function screenshotSheet(files) {
  const cols = files.length > 4 ? 3 : Math.min(files.length, 2);
  const rows = Math.ceil(files.length / cols);
  const w = Math.floor(960 / cols),
    h = Math.floor(960 / rows);
  const canvas = element('canvas');
  canvas.width = cols * w;
  canvas.height = rows * h;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#eeeae4';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  for (const [i, file] of files.entries()) {
    if (!/^image\/(png|jpeg|webp)$/.test(file.type) || file.size > 16 * 1024 * 1024)
      throw Error('请选择每张不超过 16 MiB 的 PNG、JPG 或 WebP 截图。');
    const image = await createImageBitmap(file);
    const scale = Math.min((w - 12) / image.width, (h - 34) / image.height);
    const x = (i % cols) * w,
      y = Math.floor(i / cols) * h;
    ctx.fillStyle = '#282321';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText('图' + (i + 1), x + 6, y + 21);
    ctx.drawImage(
      image,
      x + (w - scale * image.width) / 2,
      y + 28,
      image.width * scale,
      image.height * scale,
    );
    image.close();
  }
  return canvas;
}

function briefFor(method, options, blocks, task, source) {
  const { page, card, originals, entry, action, goal, retain, lead, align, direction } = options;
  const instructions = [task];
  const data = {};
  if (method === 'interface_states') {
    instructions.push('入口 ' + entry, '主操作 ' + action, '成功信号 ' + goal, '失败时需保留 ' + retain);
    data.screens = options.screenCount;
  } else if (originals) {
    instructions.push(
      ...originals.map(
        (s, i) => i + 1 + ' 【' + (source[i]?.value === s ? source[i].role : '原文') + '】' + s,
      ),
    );
    if (method === 'editable_type') {
      data.count = originals.length;
      if (lead != null) data.主行 = String(lead + 1);
      if (align) data.对齐 = align;
      instructions.push(
        '画幅 ' + options.width + ' × ' + options.height,
        '禁入框 ' + JSON.stringify(options.avoid),
      );
      if (lead != null) instructions.push('锁定主行 ' + data.主行);
      if (align) instructions.push('指定' + align);
    } else instructions.push(...blocks.filter((b) => b.text).map((b) => b.title + ' ' + b.text));
  } else {
    instructions.push(card.name, card.rule, '画幅 ' + page.width + ' × ' + page.height);
    if (method === 'visual_hierarchy')
      instructions.push(
        '目标 ' + blocks[0].text,
        blocks[1].title + ' ' + blocks[1].text,
        '文字组、左、上、字号 ' + JSON.stringify(blocks[2].rows),
      );
    if (method === 'material_guide') instructions.push('场景 ' + options.touchpoint);
    if (direction) {
      data.主方向 = direction;
      instructions.push('指定方向 ' + direction);
    }
  }
  data.brief = instructions.filter(Boolean).join('\n');
  return data;
}

export async function localReview(data, signal) {
  if (data.brief.length > 1200) throw Error('复核简报超过 1,200 字，请缩短后重试。');
  const response = await fetch(api, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
    signal,
  });
  const answer = await response.json();
  if (!response.ok || answer.id !== data.id) throw Error(answer.message || '复核失败，请重试。');
  return answer;
}

export function mountReview(root, download, applyType) {
  const el = (id) => root.getElementById('design-' + id);
  const dialog = el('review'),
    form = el('input'),
    fields = form.elements;
  const input = (name) => fields.namedItem(name);
  const value = (name) => input(name).value;
  const num = (name) => input(name).valueAsNumber;
  const files = el('files'),
    output = el('output'),
    status = el('status');
  const ctx = element('canvas').getContext('2d');
  const measure = (s, size) => {
    ctx.font = '600 ' + size + 'px ' + font;
    return ctx.measureText(s).width;
  };
  let source,
    current,
    card,
    protectedBoxes,
    catalog,
    method,
    active,
    ticket = 0;
  function message(text, error = false) {
    status.textContent = text;
    status.dataset.error = String(error);
  }
  function clear() {
    ticket++;
    active?.abort();
    active = null;
    output.replaceChildren();
    files.replaceChildren();
  }
  function choose() {
    clear();
    const hits = resolve(catalog.methods, value('task'));
    method = value('method') || (hits.length === 1 ? hits[0] : '');
    for (const part of form.querySelectorAll('[data-for]'))
      part.hidden = !part.dataset.for.split(' ').includes(method);
    for (const input of form.querySelectorAll('[data-for] :is(input,select,textarea)'))
      input.disabled = !!input.closest('[hidden]');
    const matched = catalog.methods.find((m) => m.id === 'custom_ojo_' + method);
    const text = matched
      ? '本次只运行「' + matched.name + '」'
      : hits.length > 1
        ? '匹配到多个任务，请从上方选择一项。'
        : '可输入「字阶校样」「界面状态审查」或「SVG 排样」等具体任务。';
    el('match').textContent = text;
    el('model').disabled = !method || !catalog.local;
    el('run').disabled = !method;
    message(
      method
        ? '点击规则校样查看结果，或使用本机模型复核。'
        : '选择方法后可查看样稿、校验原文，或检查界面状态。',
    );
  }

  function boxes(name) {
    try {
      const items = JSON.parse(value(name));
      if (Array.isArray(items)) return items;
    } catch {}
    throw Error('请填写禁入框数组，例如 [[100,120,300,200]]。没有时填 []。');
  }
  function optionsForRun() {
    if (method === 'interface_states') {
      const screenCount = input('screens').files.length;
      if (screenCount > 6) throw Error('最多可选六张界面截图。');
      return {
        entry: value('entry'),
        action: value('action'),
        goal: value('goal'),
        retain: value('retain'),
        screenCount,
      };
    }
    if (['visual_hierarchy', 'aesthetic_direction', 'material_guide'].includes(method)) {
      if (!current) throw Error('请先生成可用样稿。');
      return {
        page: current.project.page,
        quality: current.quality,
        target: Number(value('target')),
        card,
        touchpoint: value('touchpoint'),
        direction:
          method === 'aesthetic_direction'
            ? value('direction') ||
              ['结构秩序', '情绪色彩', '东方留白'].find((s) => value('task').includes(s))
            : '',
      };
    }
    const originals = value('copy').split('\n');
    if (!originals.every((t) => t.trim())) throw Error('请填写逐行原文，移除空行。');
    const roles = originals.map((s, i) => (source[i]?.value === s ? source[i].role : ''));
    const base = { originals, roles, keep: value('keep').split('\n').filter(Boolean), measure };
    if (method === 'cjk_typesetting')
      return {
        ...base,
        width: num('display'),
        left: num('insetL'),
        right: num('insetR'),
        price: num('price'),
        gap: num('gap'),
        size: num('size'),
      };
    const width = num('width'),
      height = num('height');
    if (
      protectedBoxes.length &&
      (width !== current.project.page.width || height !== current.project.page.height)
    )
      throw Error('当前稿含保护区。请保留源画幅，使用跨幅重排指定另一幅的保护区。');
    const avoid = [...protectedBoxes, ...boxes('avoid')];
    if (method === 'grid_reflow') {
      const sizes = [{ width, height, avoid }];
      if (value('otherW') || value('otherH') || value('otherAvoid')) {
        const next = boxes('otherAvoid');
        if (avoid.length && !next.length) throw Error('请逐幅指定保留区域。');
        sizes.push({ width: num('otherW'), height: num('otherH'), avoid: next });
      }
      const frame = Object.fromEntries(
        ['left', 'right', 'columns', 'gutter', 'span'].map((n) => [n, num(n)]),
      );
      return { ...base, sizes, frame };
    }
    return {
      ...base,
      width,
      height,
      avoid,
      background: card.paper,
      ink: card.ink,
      lead: value('lead') ? num('lead') - 1 : undefined,
      align: value('align'),
    };
  }
  function save(label, data, mime, filename) {
    const button = element('button', label);
    button.type = 'button';
    button.onclick = () => download(new Blob([data], { type: mime }), filename);
    files.append(button);
  }
  function show(result, opts, preview, ai) {
    const { doc, svg, blocks } = result;
    output.replaceChildren();
    files.replaceChildren();
    if (svg) {
      const img = element('img');
      img.alt = '可编辑文字排样预览';
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
      output.append(img);
      if (current && applyType) {
        const button = element('button', '应用文字层到画布');
        button.type = 'button';
        button.id = 'design-apply';
        button.onclick = () =>
          applyType(current, {
            doc,
            originals: opts.originals,
            lead: opts.lead ?? (ai ? Number(ai.主行) - 1 : 0),
          });
        files.append(button);
      }
      save('图层 JSON', JSON.stringify(doc, null, 2), 'application/json', 'layout.json');
      save('可编辑 SVG', svg, 'image/svg+xml', 'layout.svg');
      save('逐条原文', JSON.stringify(opts.originals), 'application/json', 'copy.json');
    } else if (preview) output.append(preview);
    if (ai) {
      const extra = Object.entries(ai).filter(([k]) =>
        ['优先检查', '断行建议', '保留项', '重排建议'].includes(k),
      );
      if (extra.length)
        blocks.push({ title: '本机模型建议 · 待核对', headers: ['项目', '内容'], rows: extra });
    }
    output.append(...blocks.map(outputBlock));
    if (!doc) {
      const text = blocks
        .map(
          (b) =>
            b.title + '\n' + (b.text ?? [b.headers, ...b.rows].map((row) => row.join('\t')).join('\n')),
        )
        .join('\n\n');
      save('下载校样报告', text, 'text/plain;charset=utf-8', '设计校样.txt');
    }
  }
  async function run(withModel) {
    if (!method || active) return;
    clear();
    const version = ticket;
    status.parentElement.scrollTop = 0;
    active = new AbortController();
    el('run').disabled = el('model').disabled = true;
    try {
      const opts = optionsForRun();
      const draft = report(method, opts);
      const preview = opts.page ? current.paint(opts.page, 720) : null;
      show(draft, opts, preview);
      message('已完成规则校样 · 仅在本机处理');
      if (matchMedia('(max-width:720px)').matches) status.scrollIntoView({ block: 'start' });
      if (!withModel) return;
      message('正在本机复核，规则校样可先查看…');
      const data = briefFor(method, opts, draft.blocks, value('task'), source);
      if (data.brief.length > 1200) throw Error('复核简报超过 1,200 字，已保留完整规则校样。');
      const sheet = opts.screenCount ? await screenshotSheet([...input('screens').files]) : preview;
      if (version !== ticket || !dialog.open) return;
      if (sheet) data.image = sheet.toDataURL('image/jpeg', 0.9);
      data.id = 'custom_ojo_' + method;
      const answer = await localReview(data, active.signal);
      if (version !== ticket || !dialog.open) return;
      const revised = report(method, opts, answer.result);
      show(revised, opts, sheet, answer.result);
      message(answer.model + ' · 已复核。模型建议请对照原稿。');
    } catch (error) {
      if (version === ticket) message(error.message, true);
    } finally {
      if (version === ticket) {
        active = null;
        el('run').disabled = false;
        el('model').disabled = !catalog.local;
      }
    }
  }

  form.oninput = () => {
    if (catalog) choose();
  };
  form.onsubmit = (event) => {
    event.preventDefault();
    run(false);
  };
  el('model').onclick = () => run(true);
  el('close').onclick = () => dialog.close();
  dialog.onclose = () => {
    clear();
    form.reset();
    input('copy').value = '';
    input('target').replaceChildren();
    current = source = protectedBoxes = null;
  };
  return {
    async open(result, brief, palette) {
      if (dialog.open) return;
      clear();
      const version = ticket;
      catalog = null;
      current = result;
      card = palette;
      const page = current?.project.page;
      source = manuscript({ copy: brief.fields });
      if (page) {
        const { lines, keep } = sourceFor(page);
        if (keep.size) {
          const names = { title: '主标题', zh: '副标题', brand: '栏题', note: '说明', date: '日期' };
          source = lines.map((l) => ({ role: names[l.field] || '附加行', value: l.value }));
        }
      }
      form.scrollTop = status.parentElement.scrollTop = 0;
      protectedBoxes = page ? exclusions(page) : [];
      input('width').value = brief.width;
      input('height').value = brief.height;
      input('copy').value = source.map((s) => s.value).join('\n');
      input('keep').value = brief.fields.brand || '';
      input('avoid').value = '[]';
      el('protection').textContent =
        '已自动保留 ' + protectedBoxes.length + ' 个保护区。这里只填写额外区域。';
      for (const g of page?.design.groups || [])
        if (!g.hidden && g.items.some((i) => i.kind === 'text' && !i.hidden))
          input('target').add(new Option(g.name || g.roles[0], g.id));
      for (const part of form.querySelectorAll('[data-for]')) part.hidden = true;
      el('run').disabled = el('model').disabled = input('method').disabled = true;
      el('match').textContent = el('policy').textContent = '';
      message('正在读取校样方法…');
      dialog.showModal();
      try {
        const response = await fetch(api);
        if (!response.ok) throw Error('无法读取方法，请重新登录工作台。');
        const choices = await response.json();
        if (version !== ticket || !dialog.open) return;
        catalog = choices;
        input('method').replaceChildren(new Option('按任务匹配', ''));
        for (const item of catalog.methods)
          input('method').add(new Option(item.name, item.id.replace(/^custom_ojo_/, '')));
        input('method').disabled = false;
        el('policy').textContent = catalog.local
          ? '本机复核每次调用一次 Qwen3-VL，不使用外部服务。'
          : '本机识图模型未启用或未安装。规则校样仍可用。';
        choose();
        input('method').focus();
      } catch (error) {
        if (version === ticket) message(error.message, true);
      }
    },
  };
}
