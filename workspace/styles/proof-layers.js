import { extent, bounds } from './people.js';

// Preserve user layers as objects, never rasterize them into the project background.
// The temporary SVG is only used to composite their appearance in previews.
export async function fixedLayers(page) {
  if (!page) return null;
  const groups = page.design.groups.filter(
    (g) => (g.manual || g.locked) && !g.ground && !g.underlay && !g.referenceMark,
  );
  const zones = (page.zones || []).filter((z) => !z.auto && z.points?.length >= 3);
  if (!groups.length && !zones.length) return null;
  const visible = groups.filter((g) => !g.hidden);
  const areas = visible.map(extent);
  const lines = new Set();
  for (const group of groups)
    for (const item of group.items) {
      if (item.line) lines.add(item.line);
      else if (Number.isInteger(item.extra)) lines.add(page.copy.extras?.[item.extra]?.id);
      else if (item.field) lines.add('f:' + item.field);
    }
  let snapshot;
  if (visible.length) {
    const svg = document.querySelector('#poster svg[data-artwork]');
    if (!svg) throw Error('请先回到画布确认固定图层。');
    const fragment = svg.cloneNode(false);
    fragment.setAttribute('width', page.width);
    fragment.setAttribute('height', page.height);
    for (const def of svg.querySelectorAll(':scope > defs')) fragment.append(def.cloneNode(true));
    for (const group of visible) {
      const node = svg.querySelector('[data-group="' + group.id + '"]');
      if (!node) throw Error('无法预览固定图层，请先保存当前作品。');
      fragment.append(node.cloneNode(true));
    }
    const url = URL.createObjectURL(
      new Blob([new XMLSerializer().serializeToString(fragment)], { type: 'image/svg+xml' }),
    );
    try {
      snapshot = new Image();
      snapshot.src = url;
      await snapshot.decode();
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  return {
    areas,
    zones,
    isFixed: (g) => g.manual || g.locked,
    prepare({ copy, buckets }, W, H) {
      if (page.width !== W || page.height !== H) throw Error('有固定图层或避让区，请保留原画幅。');
      for (const key of Object.keys(buckets)) {
        if (lines.has('f:' + key) && copy[key] !== page.copy[key])
          throw Error('请先在画布上解锁或拆组后再修改这段文字。');
        buckets[key] = buckets[key].filter((e) => !lines.has(e.id));
      }
      for (const extra of page.copy.extras || []) {
        if (lines.has(extra.id) && !copy.extras.some((e) => e.id === extra.id))
          copy.extras.push({ ...extra });
      }
    },
    restore(design, activeZones) {
      for (const zone of activeZones) {
        const b = bounds(zone);
        if (
          areas.some(
            (a, i) =>
              visible[i].items.some((t) => ['text', 'pathtext'].includes(t.kind)) &&
              a.x < b.x + b.w &&
              a.x + a.w > b.x &&
              a.y < b.y + b.h &&
              a.y + a.h > b.y,
          )
        )
          throw new RangeError('固定文字与避让区重叠，请先在画布调整位置。');
      }
      for (const group of groups) {
        design.groups.push({ ...group, id: design.groups.length });
      }
    },
    paint(ctx, W, H) {
      if (snapshot) ctx.drawImage(snapshot, 0, 0, W, H);
    },
  };
}
