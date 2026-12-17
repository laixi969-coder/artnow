import { localReview, outputBlock } from './design-desk.js';
import { interfaceReview } from './design-reports.js';
import { compose, commit, prepareCanvas, suggest } from './canvas-design.js';

function auditPath(root) {
  const paths = root
    ? [
        [root.getElementById('open'), '视觉风格', '应用风格', '画布显示所选样稿', '文案、图片和风格'],
        [root.getElementById('design-compose'), '视觉风格', '优化排版', '显示两个版本', '原始样稿和选择'],
        ...(root.getElementById('proof-board').open
          ? [
              [
                root.getElementById('proof-optimize'),
                '智能选稿',
                '优化本稿',
                '显示所选稿与候选稿',
                '已选方案和收藏',
              ],
            ]
          : []),
      ]
    : [
        [
          document.getElementById('layer-edit'),
          '对象列表',
          '编辑文字',
          '显示可编辑文本框',
          '选区与未完成文字',
        ],
        [
          document.getElementById('layer-undo'),
          '对象列表',
          '撤销',
          '上一次图层与文案同时恢复',
          '当前稿和历史',
        ],
        [
          document.getElementById('work-save'),
          '工作台',
          '保存作品',
          '我的项目可重开保存的版本',
          '当前稿和未保存的更改',
        ],
      ];
  return paths.map(([node, entry, action, goal, retain]) => {
    const rect = node?.getBoundingClientRect();
    const state = !node
      ? '找不到控件'
      : !rect.width || !rect.height
        ? '所在面板未展开'
        : node.disabled
          ? '当前不可用'
          : node.scrollWidth > node.clientWidth + 1
            ? '文字溢出'
            : node.tabIndex < 0
              ? '未加入 Tab 顺序'
              : '可用 · 在 Tab 顺序内';
    return { entry, action, goal, retain, state };
  });
}

function showAudit(container, paths, ai) {
  container.replaceChildren(
    outputBlock({
      title: '入口状态 · 打开时读取',
      headers: ['操作', '检查结果'],
      rows: paths.map((p) => [p.action, p.state]),
    }),
  );
  for (const [i, p] of paths.entries()) {
    const details = document.createElement('details');
    const summary = document.createElement('summary');
    summary.textContent = p.entry + ' · ' + p.action;
    details.append(summary, ...interfaceReview(p, ai).map(outputBlock));
    details.open = i === paths.length - 1;
    container.append(details);
  }
}

export function mountFlow(editor, adopt) {
  const studio = editor.studio;
  const dialog = document.createElement('dialog');
  dialog.id = 'design-flow';
  dialog.setAttribute('aria-label', '优化排版');
  document.body.append(dialog);
  const shell = document.createElement('div');
  dialog.append(shell);
  const root = shell.attachShadow({ mode: 'open' });
  root.innerHTML = `
    <link rel="stylesheet" href="/styles/design-flow.css">
    <header><h2>优化排版</h2><button id="cancel" type="button">返回</button></header>
    <div id="body">
      <div id="controls">
        <label>优化目标<select id="method"></select></label>
        <label id="lens-label">审美方向<select id="lens"><option value="">根据原稿选择</option><option>结构秩序</option><option>情绪色彩</option><option>东方留白</option></select></label>
        <label id="target-label">第一眼目标<select id="target"></select></label>
        <label id="copy-label">逐行文案<textarea id="words" rows="5" maxlength="4000" placeholder="每行一条，保留锁定层和手动对象"></textarea></label>
        <label id="lead-label">主行<select id="lead"></select></label>
        <label id="align-label">对齐方式<select id="align"><option value="">根据版面选择</option><option>左对齐</option><option>居中</option><option>右对齐</option></select></label>
        <div id="hint"></div>
        <button type="button" id="model" disabled>本机模型优化</button>
        <small id="policy"></small>
        <p id="advice"></p>
      </div>
      <div id="spread">
        <figure><figcaption>原稿</figcaption><div id="before"></div></figure>
        <figure><figcaption>候选稿</figcaption><div id="after"></div></figure>
      </div>
      <section id="audit" hidden></section>
    </div>
    <footer><div id="status" role="status" tabindex="-1"></div><button id="retry" hidden>重试</button>
      <button id="apply" disabled>应用到画布</button></footer>`;
  const $ = (id) => root.getElementById(id);
  let ticket = 0,
    flight,
    busy = false,
    session;
  function reset() {
    ticket++;
    flight?.abort();
    flight = null;
    $('apply').disabled = $('model').disabled = true;
    $('retry').hidden = true;
  }
  function status(text, error = false) {
    $('status').textContent = text;
    $('status').dataset.error = String(error);
  }
  function fail(err, retry) {
    status(err.message || '处理失败，原稿已保留。', true);
    $('retry').hidden = false;
    $('retry').onclick = retry;
    $('retry').focus();
  }
  function preview(page, slot) {
    const svg = studio.svgFor(page, true);
    svg.setAttribute('aria-label', slot === 'before' ? '原稿预览' : '候选稿预览');
    $(slot).replaceChildren(svg);
  }
  const read = () => ({
    lead: $('lead').value === '' ? undefined : Number($('lead').value),
    align: $('align').value,
    lens: $('lens').value,
    target: Number($('target').value),
    preset: session.draft?.preset,
    words: $('method').value === 'editable_type' ? $('words').value.split('\n') : null,
  });
  function controls(method) {
    const audit = method === 'interface_states',
      preset = !!session.draft?.preset;
    const type = ['editable_type', 'aesthetic_direction', 'grid_reflow', 'cjk_typesetting'].includes(
      method,
    );
    $('lens-label').hidden = method !== 'aesthetic_direction';
    $('copy-label').hidden = method !== 'editable_type' || preset;
    $('lead-label').hidden = !type || preset;
    $('align-label').hidden = !type || preset;
    $('target-label').hidden = method !== 'visual_hierarchy';
    $('model').hidden = preset;
    $('model').textContent = audit ? '本机模型审查' : '本机模型优化';
    $('apply').hidden = $('spread').hidden = audit;
    $('audit').hidden = !audit;
    $('hint').textContent = audit
      ? '检查打开前的工作台控件，展开查看六种状态的验收步骤。'
      : session.draft?.result
        ? '采用当前风格样稿后写入文字层。撤销排版可回到左侧样稿。'
        : '保留当前底图、锁定层和手动对象。应用后可在对象列表逐层修改，或一次撤销。';
    $('policy').textContent = preset
      ? '沿用校样坐标，以工作台内置字形显示。'
      : session.local
        ? '每次点击仅运行一次本机模型。'
        : '本机模型不可用，使用规则排版。';
  }
  async function request(method, opts, signal) {
    const { page, paths, context } = session;
    const data = { id: 'custom_ojo_' + method };
    if (method === 'interface_states') {
      data.brief = paths.map((p) => [p.entry, p.action, p.state, p.goal, p.retain].join(' · ')).join('\n');
    } else {
      const lines = opts.words
        ? opts.words.map((value) => ({ value, field: '原文' }))
        : context.source.lines;
      data.brief = [
        page.width + ' × ' + page.height,
        page.design.label,
        ...lines.map((l, i) => i + 1 + ' ' + l.field + ' ' + l.value),
        '避让 ' + JSON.stringify(context.avoid),
      ].join('\n');
      if (method === 'editable_type') {
        data.count = lines.length;
        if (opts.lead != null) data.主行 = String(opts.lead + 1);
        if (opts.align) data.对齐 = opts.align;
      } else {
        if (method === 'aesthetic_direction' && opts.lens) data.主方向 = opts.lens;
        if (method === 'visual_hierarchy') data.brief += '\n首读 ' + page.design.groups[opts.target]?.name;
        data.image = await editor.preview(page);
      }
    }
    return localReview(data, signal);
  }
  async function run(withModel = false) {
    if (!session || busy) return;
    reset();
    const current = ticket,
      s = session,
      method = $('method').value,
      opts = read();
    const audit = method === 'interface_states';
    controls(method);
    if (!withModel) {
      s.candidate = null;
      $('advice').textContent = '';
      $('after').replaceChildren();
    }
    status(withModel ? '本机模型正在处理…' : audit ? '正在检查控件…' : '正在排版…');
    flight = new AbortController();
    try {
      const answer = withModel ? await request(method, opts, flight.signal) : null;
      if (ticket !== current) return;
      const ai = answer?.result;
      if (audit) {
        showAudit($('audit'), s.paths, ai);
        status('已读取 ' + s.paths.length + ' 个控件。状态表中的行为待验证。');
      } else {
        const next = await compose(s.context, method, opts, ai);
        if (ticket !== current) return;
        preview({ ...s.page, design: { ...s.page.design, groups: next.groups }, copy: next.copy }, 'after');
        s.candidate = next;
        status(next.detail);
      }
      if (answer)
        $('advice').textContent =
          answer.model +
          ' 建议\n' +
          Object.entries(ai)
            .map(([k, v]) => k + ' · ' + v)
            .join('\n');
    } catch (err) {
      if (ticket === current) fail(err, () => run(withModel));
    } finally {
      if (ticket === current) {
        flight = null;
        $('apply').disabled = !s.candidate?.changed;
        $('model').disabled = !s.local || (method === 'editable_type' && !s.candidate);
      }
    }
  }
  function updateLead() {
    const choice = $('lead').value;
    const input =
      $('method').value === 'editable_type'
        ? $('words').value.split('\n')
        : session.context.source.lines.map((l) => l.value);
    $('lead').replaceChildren(new Option('自动选择', ''));
    input.forEach((value, i) => $('lead').add(new Option(i + 1 + ' · ' + value.slice(0, 40), i)));
    if (choice && input[choice]) $('lead').value = choice;
  }
  let delay;
  $('words').oninput = () => {
    reset();
    session.candidate = null;
    $('after').replaceChildren();
    $('advice').textContent = '';
    status('文案已修改，正在重新排版…');
    updateLead();
    clearTimeout(delay);
    delay = setTimeout(() => run(), 260);
  };
  $('controls').onchange = (e) => {
    if (e.target === $('words')) return;
    clearTimeout(delay);
    if (e.target === $('method')) updateLead();
    run();
  };
  $('model').onclick = () => run(true);
  $('cancel').onclick = () => dialog.close();
  dialog.oncancel = (e) => {
    if (busy) e.preventDefault();
  };
  dialog.onclose = () => {
    if (dialog.open) return;
    reset();
    clearTimeout(delay);
    $('words').value = '';
    session = null;
    for (const id of ['before', 'after', 'audit', 'lead', 'target', 'advice', 'method'])
      $(id).replaceChildren();
  };
  $('apply').onclick = async () => {
    if (busy || !session?.candidate || flight) return;
    const { draft, identity, candidate, live, page } = session;
    busy = true;
    $('controls').inert = true;
    $('cancel').disabled = $('apply').disabled = true;
    $('retry').hidden = true;
    try {
      if (
        identity !== editor.identity() ||
        live !== studio.state.design ||
        (!draft?.result &&
          (JSON.stringify(page.copy) !== JSON.stringify(studio.state.copy) ||
            JSON.stringify(page.design.groups) !== JSON.stringify(studio.state.groups))) ||
        (draft?.result && !draft.valid())
      )
        throw Error('原稿已变化，请返回并重新排版。');
      if (draft?.result) {
        status('正在采用样稿…');
        await adopt(page);
        session.draft = null;
        session.live = studio.state.design;
        session.identity = editor.identity();
        session.page = editor.current();
      }
      commit(studio, candidate);
      dialog.close();
    } catch (err) {
      fail(err, () => $('apply').click());
      $('apply').disabled = false;
    } finally {
      $('controls').inert = false;
      $('cancel').disabled = busy = false;
    }
  };
  return async function open(draft) {
    if (dialog.open) return;
    const identity = editor.identity();
    if (!draft?.result) {
      if (!studio.state.design || !(await studio.layerTools().text.flush())) return;
      await studio.flushCaption();
      if (identity !== editor.identity() || dialog.open) return;
    }
    const page = draft?.result?.project.page || editor.current();
    if (!page) throw Error('请先打开一份稿件。');
    const paths = auditPath(draft?.root);
    const live = studio.state.design;
    reset();
    const current = ticket;
    dialog.showModal();
    $('body').scrollTop = 0;
    $('method').disabled = true;
    $('spread').hidden = $('apply').hidden = false;
    $('audit').hidden = true;
    $('hint').textContent = $('policy').textContent = '';
    $('controls').inert = true;
    $('apply').textContent = draft?.result ? '采用样稿并应用排版' : '应用到画布';
    $('lens').value = $('align').value = '';
    status('正在读取原稿…');
    try {
      const [catalog, context] = await Promise.all([
        fetch('/v1/copy/design').then((r) => {
          if (!r.ok) throw Error('请重新登录后再试。');
          return r.json();
        }),
        prepareCanvas(editor, page),
      ]);
      if (ticket !== current || !dialog.open) return;
      $('controls').inert = false;
      session = { draft, page, identity, live, paths, context, local: catalog.local };
      preview(page, 'before');
      const { lines, keep } = context.source;
      $('words').value = lines.map((l) => l.value).join('\n');
      for (const g of page.design.groups)
        if (!keep.has(g)) $('target').add(new Option(g.name || g.items[0]?.value, g.id));
      for (const m of catalog.methods)
        $('method').add(new Option(m.name, m.id.replace(/^custom_ojo_/, '')));
      $('method').value = draft?.preset
        ? 'editable_type'
        : draft?.method || suggest(page, draft?.result?.quality);
      updateLead();
      $('method').disabled = !!draft?.preset;
      if (draft?.preset) $('lead').value = String(draft.preset.lead);
      $('method').focus();
      await run();
    } catch (err) {
      if (ticket === current) {
        dialog.close();
        throw err;
      }
    }
  };
}
