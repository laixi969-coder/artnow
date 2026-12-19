import { describeProof } from './choices.js';
import { reviewPoster } from './poster-review.js';
import { prepareStyle } from './render.js';
import { inspect, shortlist, compareHierarchy } from './ranking.js';
import { compositionOptions } from './directions.js';
import { bounds, move, extent } from './people.js';

const compositionName = Object.fromEntries(compositionOptions);
const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));
const same = (a, b) => Math.abs(a - b) < 0.01;
const hits = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
const eligible = (g) =>
  g.roles?.length === 1 &&
  !g.locked &&
  !g.manual &&
  !g.hidden &&
  g.items.every((i) => i.kind === 'text');

// Each alternative only touches one role. Keep the original line breaks, type, art and other layers.
export function redraw(item, index, history) {
  const page = item.project.page;
  const { design, width: W, height: H } = page;
  const group = design.groups[index];
  if (!group || !eligible(group)) return;
  const b = group.bounds,
    role = group.roles[0];
  const obstacles = page.zones
    .map(bounds)
    .concat(design.groups.filter((g) => g !== group && !g.hidden).map(extent));
  const candidates = [];
  for (const scale of [1, 0.91, 1.08]) {
    const w = b.w * scale,
      h = b.h * scale;
    const ratio = (design.stats.placements?.[role]?.scale || 1) * scale;
    if (ratio < 0.72 || ratio > 1.3) continue;
    for (const x of new Set([b.x, 0.05 * W, (W - w) / 2, 0.95 * W - w, b.x + 0.09 * W, b.x - 0.09 * W]))
      for (const y of new Set([b.y, b.y - H * 0.045, b.y + H * 0.045, b.y + H * 0.1, b.y - H * 0.1])) {
        const box = { x, y, w, h };
        if (x < 0 || x + w > W || y < 0 || y + h > H || obstacles.some((a) => hits(a, box))) continue;
        if (history.some((v) => same(v.x, x) && same(v.y, y) && same(v.w, w))) continue;
        // A plate or decoration can be tens of MB. Copy only the target group,
        // and keep its signature in sync without modifying earlier candidates.
        const updated = structuredClone(group);
        move(updated, box);
        const roles = design.signature.styleRoles;
        const next = {
          ...design,
          groups: design.groups.with(index, updated),
          stats: { ...design.stats },
          signature: {
            ...design.signature,
            styleRoles: { ...roles, [role]: { ...roles[role], group: updated } },
          },
        };
        next.signature.positions = next.groups.flatMap((g) => [g.bounds.x, g.bounds.y]);
        next.stats.placements = {
          ...next.stats.placements,
          [role]: { x: x / W, y: y / H, scale: ratio },
        };
        const changed = { ...page, design: next };
        const quality = reviewPoster(changed,item.sample,inspect(changed,item.sample));
        if (quality.error || quality.reviewRisk>item.quality.reviewRisk) continue;
        candidates.push({ ...item, quality, project: { ...item.project, page: changed } });
      }
  }
  return shortlist(candidates, 1, [item])[0];
}

export function proofBoard(root, { select, download, optimize, apply }) {
  const el = (id) => root.getElementById(id);
  const dialog = el('proof-board'),
    list = el('proof-list'),
    info = el('proof-info'),
    role = el('proof-role');
  let expanded=false, ticket = 0,
    items = [],
    selected = 0,
    pinned = null,
    stars = new Set(),
    undo = [],
    history = new Map();
  function reset() {
    compare.open = false;
    ticket++;
    items = [];
    stars.clear();
    undo = [];
    history.clear();
    pinned = null;
    list.replaceChildren();
    el('proof-view').replaceChildren();
    if (dialog.open) dialog.close();
  }
  dialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    reset();
  });
  const compare = el('proof-compare');
  function describePair() {
    if (compare.open && pinned && items[selected])
      compare.querySelector('p').textContent = compareHierarchy(pinned.quality, items[selected].quality);
  }
  compare.ontoggle = describePair;
  el('proof-back').onclick = reset;
  const show = (message) => (info.textContent = message);
  async function open(options, current) {
    reset();
    const job = ticket;
    expanded=false;
    selected = 0;
    el('proof-controls').hidden = el('proof-tools').hidden = true;
    dialog.showModal();
    const pool = [],
      reasons = new Map();
    const failure = (msg) => reasons.set(msg, (reasons.get(msg) || 0) + 1);
    try {
      const modes = [
        options.composition,
        ...Object.keys(compositionName).filter((k) => k !== options.composition),
      ];
      // Only the original upload is common to the four modes in this job.
      const analysis = {};
      for (let i = 0; i < modes.length; i++) {
        const composition = modes[i];
        show('正在试排 · ' + compositionName[composition] + '（' + (i + 1) + ' / 4）');
        await nextFrame();
        if (job !== ticket) return;
        const make = await prepareStyle({
          ...options,
          analysis,
          composition,
          plateDraw: i === 0 ? options.plateDraw : 0,
        });
        if (job !== ticket) return;
        for (let draw = 0; draw < (i === 0 ? 12 : 6); draw++) {
          try {
            const result = make((draw * (i === 0 ? 1 : 2) + options.draw) % 13);
            if (result.quality.error) failure(result.quality.error);
            else pool.push(result);
          } catch (err) {
            if (!(err instanceof RangeError)) throw err;
            failure(err.message);
          }
        }
      }
      items = shortlist(pool, 6, current.quality.error ? [] : [current]);
      const reason = [...reasons].sort((a, b) => b[1] - a[1])[0]?.[0];
      if (!items.length) {
        show('未找到合适版式。' + (reason || '请调整文案或构图。') + ' 当前样稿已保留。');
        return;
      }
      show(
        '试排 30 稿 · 入选 ' +
          items.length +
          ' 稿' +
          (reason ? ' · 已筛除' + (30 - pool.length) + '稿，主要原因为' + reason : ''),
      );
      pinned = current;
      el('proof-controls').hidden = el('proof-tools').hidden = false;
      render();
    } catch (e) {
      if (job === ticket) show(e.message || '试排失败，请重试。');
    }
  }
  function render() {
    const item = items[selected],
      page = item.project.page;
    const view = el('proof-view');
    view.replaceChildren();
    const previews = pinned ? [pinned, item] : [item];
    view.dataset.count = previews.length;
    for (const proof of previews) {
      const fig = document.createElement('figure');
      const label = document.createElement('figcaption');
      const n = items.indexOf(proof);
      label.textContent =
        (n < 0 ? '原样稿' : '方案 ' + (n + 1)) +
        ' · ' +
        (proof.project.page.design.signature.artFrame?.name || compositionName[proof.project.page.design.signature.styleComposition]);
      fig.append(proof.paint(proof.project.page, 1152), label);
      view.append(fig);
    }
    compare.hidden = !pinned || pinned === item;
    if (compare.hidden) compare.open = false;
    describePair();
    el('proof-reason').textContent=describeProof(page)+'　'+(page.design.stats.layoutMethods||[]).slice(0,2).join(' · ');
    el('proof-score').textContent = item.score + ' 分';
    el('proof-parts').textContent = Object.entries(item.parts)
      .map(([k, v]) => k + ' ' + v)
      .join('  ·  ');
    el('proof-warning').textContent =
      page.design.stats.peopleFit === 'unavailable'
        ? '人物识别不可用，请手动检查避让。'
        : item.quality.warning || item.quality.advice || '';
    el('proof-pin').textContent = pinned ? '结束对比' : '固定为对照';
    el('proof-star').textContent = stars.has(item) ? '★ 已暂存' : '☆ 本轮暂存';
    el('proof-star').setAttribute('aria-pressed', String(stars.has(item)));
    el('proof-series').disabled = !stars.size;
    el('proof-series').textContent = '导出暂存工程 (' + stars.size + ')';
    el('proof-pin').disabled = !pinned && items.length < 2;
    el('proof-undo').disabled = !undo.some((step) => step.index === selected);
    const previous = role.value;
    role.replaceChildren();
    page.design.groups.forEach((g, index) => {
      if (eligible(g)) role.add(new Option(g.name, index));
    });
    if ([...role.options].some((o) => o.value === previous)) role.value = previous;
    el('proof-redraw').disabled = !role.options.length;
    list.replaceChildren();
    const more=el('proof-more');
    more.hidden=items.length<=3;
    more.textContent=expanded?'收起方案':'再看 '+(items.length-3)+' 稿 ↓';
    more.setAttribute('aria-expanded',String(expanded));
    list.dataset.expanded=String(expanded);
    items.forEach((proof, index) => {
      const tile = document.createElement('button');
      tile.type = 'button';
      tile.setAttribute('aria-pressed', String(index === selected));
      const caption = document.createElement('span');
      caption.textContent =
        (stars.has(proof) ? '★ ' : '') + '0' + (index + 1) + '　' + describeProof(proof.project.page);
      tile.hidden=!expanded && index>=3;
      tile.title=proof.score+' 分 · '+(proof.project.page.design.stats.layoutMethods||[]).join('、');
      tile.append(proof.paint(proof.project.page, 300), caption);
      tile.onclick = () => {
        selected = index;
        render();
        list.children[index].focus({ preventScroll: true });
      };
      list.append(tile);
    });
  }
  el('proof-more').onclick=()=>{
    expanded=!expanded;
    if(!expanded && selected>=3) selected=0;
    render();
  };
  el('proof-apply').onclick=async()=>{
    const item=items[selected];
    if(!item || dialog.inert)return;
    dialog.inert=true;
    try{
      const page=item.project.page;
      await apply({...page,design:{...page.design,stats:{...page.design.stats,adopted:selected+1}}});
      reset();
    } catch(error) {
      show(error.message || '无法采用，原稿已保留。');
    } finally { dialog.inert=false; }
  };
  el('proof-pin').onclick = () => {
    pinned = pinned ? null : items[selected];
    if (pinned && items.length > 1) selected = (selected + 1) % items.length;
    if(selected>=3) expanded=true;
    render();
  };
  el('proof-star').onclick = () => {
    const item = items[selected];
    if (stars.has(item)) stars.delete(item);
    else stars.add(item);
    render();
  };
  el('proof-series').onclick = () => {
    if (!stars.size) return;
    const series = [...stars].map((item) => item.project.page);
    const doc = { ...items[selected].project, page: series[0], series, seriesIndex: 0 };
    download(
      new Blob([JSON.stringify(doc)], { type: 'application/json' }),
      'ArtNow · 暂存方案.pianke.json',
    );
  };
  el('proof-redraw').onclick = () => {
    const item = items[selected],
      index = Number(role.value),
      key = selected + '-' + index;
    const visited = history.get(key) || [item.project.page.design.groups[index].bounds];
    const result = redraw(item, index, visited);
    if (!result) {
      el('proof-warning').textContent = '这里没有更多可用位置，已保留原稿。请选择其他文字组。';
      return;
    }
    history.set(key, [...visited, result.project.page.design.groups[index].bounds]);
    undo.push({ index: selected, item });
    if (stars.delete(item)) stars.add(result);
    items[selected] = result;
    render();
  };
  el('proof-undo').onclick = () => {
    const index = undo.findLastIndex((step) => step.index === selected);
    if (index < 0) return;
    const [{ item }] = undo.splice(index, 1);
    if (stars.delete(items[selected])) stars.add(item);
    items[selected] = item;
    render();
  };
  el('proof-optimize').onclick = () => {
    const item=items[selected];
    if (item) optimize(item,null,()=>dialog.open && items[selected]===item);
  };
  el('proof-select').onclick = () => {
    const item = items[selected];
    if (!item) return;
    select({ ...item, preview: item.paint(item.project.page) });
    reset();
  };
  return { open, reset };
}
