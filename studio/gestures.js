import { bounds, clamp, copy, uid } from './artwork.js';

const ns = 'http://www.w3.org/2000/svg';
const sameId = (a, b) => String(a) === String(b);
const idsOf = (items) => items.map((e) => String(e.id));
const pointDistance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const isBackground = (e) => e.role === 'background' || e.role === 'paper';
function boxBetween(a, b) {
  return {
    x: Math.min(a.x, b.x),
    y: Math.min(a.y, b.y),
    w: Math.abs(a.x - b.x),
    h: Math.abs(a.y - b.y),
  };
}
function hits(a, b) {
  return a.x <= b.x + b.w && b.x <= a.x + a.w && a.y <= b.y + b.h && b.y <= a.y + a.h;
}
function node(name, attrs) {
  const el = document.createElementNS(ns, name);
  for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, String(value));
  return el;
}
function mapToArt(svg, evt) {
  const ctm = svg?.getScreenCTM();
  if (!ctm) return null;
  try {
    const p = new DOMPoint(evt.clientX, evt.clientY).matrixTransform(ctm.inverse());
    return Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: p.x, y: p.y } : null;
  } catch {
    return null;
  }
}
function marked(evt, name) {
  return evt.target instanceof Element
    ? evt.target.closest('[' + name + ']')?.getAttribute(name)
    : null;
}
const canSelect = (e) => e && !e.hidden && !e.locked;

function grouped(doc, id) {
  const item = doc.elements.find((e) => sameId(e.id, id));
  if (!canSelect(item)) return [];
  return item.group != null && item.group !== ''
    ? doc.elements.filter((e) => canSelect(e) && e.group === item.group)
    : [item];
}

function newSize(old, handle, p, keepRatio) {
  const west = handle.includes('w'),
    north = handle.includes('n');
  const anchor = { x: west ? old.x + old.w : old.x, y: north ? old.y + old.h : old.y };
  let sx = Math.max(0.025, (west ? anchor.x - p.x : p.x - anchor.x) / Math.max(0.01, old.w));
  let sy = Math.max(0.025, (north ? anchor.y - p.y : p.y - anchor.y) / Math.max(0.01, old.h));
  if (keepRatio) {
    const dw = old.w * old.w,
      dh = old.h * old.h;
    sx = sy = (dw * sx + dh * sy) / Math.max(0.001, dw + dh);
  }
  const w = old.w * sx,
    h = old.h * sy;
  return { x: west ? anchor.x - w : anchor.x, y: north ? anchor.y - h : anchor.y, w, h, sx, sy };
}
function resized(e, old, n) {
  const scale = Math.sqrt(n.sx * n.sy),
    result = {
      x: n.x + (e.x - old.x) * n.sx,
      y: n.y + (e.y - old.y) * n.sy,
      w: Math.max(0.02, e.w * n.sx),
      h: Math.max(0.02, e.h * n.sy),
    };
  if (e.fontSize != null) result.fontSize = Math.max(0.75, e.fontSize * scale);
  if (e.strokeWidth != null) result.strokeWidth = e.strokeWidth * scale;
  if (e.radius != null) result.radius = e.radius * scale;
  if (e.inkOffset != null) result.inkOffset = e.inkOffset * n.sy;
  if (e.cropX != null) result.cropX = e.cropX * n.sx;
  if (e.cropY != null) result.cropY = e.cropY * n.sy;
  if (Array.isArray(e.lineWidths)) result.lineWidths = e.lineWidths.map((w) => w * n.sx);
  if (Array.isArray(e.points))
    result.points = e.points.map((p) =>
      Array.isArray(p) ? [p[0] * n.sx, p[1] * n.sy] : { ...p, x: p.x * n.sx, y: p.y * n.sy }
    );
  return result;
}

export function bindGestures({
  container,
  getDoc,
  getSelection,
  getTool,
  setTool,
  select,
  begin,
  changed,
  paint,
  editText,
  notice,
}) {
  const art = () => container.querySelector(':scope > svg') || container.querySelector('svg');
  const savedTouch = container.style.touchAction,
    savedSelect = container.style.userSelect;
  container.style.touchAction = 'none';
  container.style.userSelect = 'none';
  let active = null,
    frame = 0,
    lastTap = null,
    lastEdit = null;
  function redraw() {
    if (!frame)
      frame = requestAnimationFrame(() => {
        frame = 0;
        paint();
      });
  }
  function stopFrame() {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
  }
  function cleanupPreview() {
    art()?.querySelector('[data-gesture-preview]')?.remove();
  }
  function within(p, doc) {
    return { x: clamp(p.x, 0, doc.width), y: clamp(p.y, 0, doc.height) };
  }
  function preview(g, p) {
    const svg = art();
    if (!svg) return;
    let parent = svg.querySelector('[data-gesture-preview]');
    if (!parent) {
      parent = node('g', { 'data-gesture-preview': '', 'pointer-events': 'none' });
      svg.appendChild(parent);
    }
    const extra = { 'vector-effect': 'non-scaling-stroke', 'stroke-width': 1.5 };
    if (g.kind === 'path') {
      const coords = g.points
        .concat([p])
        .map((v) => v.x + ',' + v.y)
        .join(' ');
      parent.replaceChildren(
        node('polyline', {
          points: coords,
          fill: 'none',
          stroke: '#16805a',
          'stroke-linejoin': 'round',
          'stroke-linecap': 'round',
          ...extra,
        })
      );
    } else {
      const r = boxBetween(g.start, p),
        zone = g.kind === 'zone';
      parent.replaceChildren(
        node('rect', {
          x: r.x,
          y: r.y,
          width: r.w,
          height: r.h,
          fill: zone ? '#eb874d' : '#539974',
          'fill-opacity': zone ? 0.16 : 0.1,
          stroke: zone ? '#cb6337' : '#31734c',
          'stroke-dasharray': '5 3',
          ...extra,
        })
      );
    }
  }
  function commitStart(g) {
    if (!g.begun) {
      begin();
      g.begun = true;
    }
  }
  function finishCapture(id) {
    try {
      if (container.hasPointerCapture(id)) container.releasePointerCapture(id);
    } catch {}
  }
  function selectionBox(doc, ids) {
    return doc.elements.filter((e) => canSelect(e) && ids.includes(String(e.id)));
  }
  function setSelection(ids) {
    select([...new Set(ids.map(String))]);
  }
  function down(evt) {
    if (active || evt.button !== 0 || evt.isPrimary === false) return;
    const doc = getDoc(),
      svg = art(),
      pos = mapToArt(svg, evt);
    if (!doc || !svg || !pos) return;
    const tool = getTool(),
      before = (getSelection() || []).map(String),
      handle = marked(evt, 'data-resize');
    const id = marked(evt, 'data-element'),
      hit = id != null ? grouped(doc, id) : [],
      target = hit.find((e) => sameId(e.id, id));
    const g = {
      pointer: evt.pointerId,
      client: { x: evt.clientX, y: evt.clientY },
      start: pos,
      doc,
      before,
      kind: 'marquee',
      shifted: evt.shiftKey,
      duplicate: evt.altKey,
      moved: false,
      begun: false,
      items: [],
      points: [],
      tapId: null,
      collapse: null,
    };
    if (tool === 'zone' || tool === 'path') {
      g.kind = tool;
      g.start = within(pos, doc);
      g.points = [g.start];
    } else if (tool && tool !== 'select') {
      return;
    } else if (handle && ['nw', 'ne', 'sw', 'se'].includes(handle) && before.length) {
      g.kind = 'resize';
      g.handle = handle;
      g.items = selectionBox(doc, before).map(copy);
      if (!g.items.length) return;
      g.box = bounds(g.items);
    } else if (target) {
      const hitIds = idsOf(hit),
        already = hitIds.every((v) => before.includes(v));
      g.tapId = String(target.id);
      if (isBackground(target) && !already && !evt.shiftKey) {
        g.kind = 'background-tap';
        g.collapse = hitIds;
      } else {
        let chosen = before;
        if (evt.shiftKey)
          chosen = already ? before.filter((v) => !hitIds.includes(v)) : [...before, ...hitIds];
        else if (!already) chosen = hitIds;
        else g.collapse = hitIds;
        if (chosen !== before) {
          setSelection(chosen);
          paint();
        }
        g.kind = evt.shiftKey && already ? 'toggle' : 'move';
        g.items = selectionBox(doc, chosen).map(copy);
      }
    }
    active = g;
    try {
      container.setPointerCapture(evt.pointerId);
    } catch {}
    evt.preventDefault();
  }
  function track(g, evt, final = false) {
    let pos = mapToArt(art(), evt);
    if (!pos || getDoc() !== g.doc) return;
    const delta = pointDistance(g.client, { x: evt.clientX, y: evt.clientY });
    if (!g.moved && delta < (evt.pointerType === 'touch' ? 5 : 3)) return;
    g.moved = true;
    if (g.kind === 'background-tap') g.kind = 'marquee';
    if (g.kind === 'move' || g.kind === 'resize') {
      if (!g.items.length) return;
      commitStart(g);
      if (g.kind === 'move' && g.duplicate && !g.copyIds) {
        const groupedIds = new Map();
        const copies = g.items.map((old) => {
          const item = { ...copy(old), id: uid() };
          delete item.field;
          delete item.referenceId;
          if (item.role === 'background') item.role = 'image';
          if (item.group) {
            if (!groupedIds.has(item.group)) groupedIds.set(item.group, uid());
            item.group = groupedIds.get(item.group);
          }
          return item;
        });
        g.doc.elements.push(...copies);
        g.items = copies.map(copy);
        g.copyIds = idsOf(copies);
        setSelection(g.copyIds);
      }
      let dx = pos.x - g.start.x,
        dy = pos.y - g.start.y;
      if (g.kind === 'move' && evt.shiftKey) {
        if (Math.abs(dx) > Math.abs(dy)) dy = 0;
        else dx = 0;
      }
      const shapeOnly = g.items.length === 1 && g.items[0].type === 'shape' && !g.items[0].rotation;
      const size =
        g.kind === 'resize'
          ? newSize(
              g.box,
              g.handle,
              pos,
              evt.shiftKey || !shapeOnly || g.items.some((e) => e.ratioLocked)
            )
          : null;
      for (const origin of g.items) {
        const current = g.doc.elements.find((e) => sameId(e.id, origin.id));
        if (!canSelect(current)) continue;
        Object.assign(
          current,
          size ? resized(origin, g.box, size) : { x: origin.x + dx, y: origin.y + dy }
        );
      }
      if (!final) redraw();
    } else if (g.kind === 'zone' || g.kind === 'path' || g.kind === 'marquee') {
      pos = within(pos, g.doc);
      if (g.kind === 'path') {
        const matrix = art().getScreenCTM(),
          pixelsPerUnit = Math.max(0.0001, Math.hypot(matrix.a, matrix.b));
        if (
          pointDistance(g.points.at(-1), pos) * pixelsPerUnit >= 2 ||
          (final && pointDistance(g.points.at(-1), pos) > 0.001)
        )
          g.points.push(pos);
      }
      g.end = pos;
      if (!final) preview(g, pos);
    }
  }
  function move(evt) {
    if (!active || active.pointer !== evt.pointerId) return;
    track(active, evt);
    evt.preventDefault();
  }
  function startEdit(id) {
    const el = getDoc()?.elements?.find((e) => sameId(e.id, id));
    if (!canSelect(el) || !['text', 'pathText'].includes(el.type)) return;
    const now = performance.now();
    if (lastEdit?.id === id && now - lastEdit.at < 260) return;
    lastEdit = { id, at: now };
    editText(id);
  }
  function tap(g, evt) {
    if (g.kind === 'marquee') {
      if (!g.shifted) {
        setSelection([]);
        paint();
      }
      lastTap = null;
      return;
    }
    if (g.kind === 'zone' || g.kind === 'path') {
      notice?.(g.kind === 'zone' ? '在画布上拖出避让区。' : '在画布上拖出文字路径。');
      return;
    }
    if (g.collapse && !g.shifted) {
      setSelection(g.collapse);
      paint();
    }
    if (!g.tapId || g.shifted) return;
    const now = performance.now(),
      p = { x: evt.clientX, y: evt.clientY };
    if (lastTap?.id === g.tapId && now - lastTap.at < 380 && pointDistance(p, lastTap.p) < 8) {
      lastTap = null;
      startEdit(g.tapId);
    } else lastTap = { id: g.tapId, at: now, p };
  }
  function end(evt) {
    const g = active;
    if (!g || g.pointer !== evt.pointerId) return;
    if (g.doc !== getDoc()) {
      cancel(evt);
      return;
    }
    track(g, evt, true);
    stopFrame();
    active = null;
    cleanupPreview();
    finishCapture(g.pointer);
    if (!g.moved) {
      tap(g, evt);
      return;
    }
    lastTap = null;
    if (g.kind === 'move' || g.kind === 'resize') {
      if (g.begun) changed();
      return;
    }
    if (g.kind === 'zone' && g.end) {
      const zone = boxBetween(g.start, g.end);
      if (zone.w > 0.5 && zone.h > 0.5) {
        begin();
        (g.doc.zones ??= []).push(zone);
        setTool('select');
        changed();
      } else notice?.('避让区需要宽度和高度。');
    } else if (g.kind === 'marquee' && g.end) {
      const box = boxBetween(g.start, g.end),
        found = [];
      for (const e of g.doc.elements) {
        if (canSelect(e) && !isBackground(e) && hits(box, bounds([e])))
          found.push(...idsOf(grouped(g.doc, e.id)));
      }
      setSelection(g.shifted ? g.before.concat(found) : found);
      paint();
    } else if (g.kind === 'path' && g.points.length >= 2) {
      const fontSize = clamp(Math.min(g.doc.width, g.doc.height) * 0.05, 10, 160);
      const minX = Math.min(...g.points.map((p) => p.x)),
        minY = Math.min(...g.points.map((p) => p.y));
      const maxX = Math.max(...g.points.map((p) => p.x)),
        maxY = Math.max(...g.points.map((p) => p.y));
      const x = minX - fontSize * 0.1,
        y = minY - fontSize;
      const el = {
        id: uid(),
        type: 'pathText',
        role: 'path',
        x,
        y,
        w: Math.max(fontSize, maxX - x + fontSize * 0.1),
        h: Math.max(fontSize * 1.3, maxY - y + fontSize * 0.3),
        text: '路径文字',
        fontFamily: 'Helvetica Neue, PingFang SC, sans-serif',
        fontSize,
        fontWeight: 600,
        color: g.doc.ink || '#141613',
        align: 'left',
        lineHeight: 1.12,
        rotation: 0,
        opacity: 1,
        locked: false,
        hidden: false,
        points: g.points.map((p) => [p.x - x, p.y - y]),
      };
      begin();
      g.doc.elements.push(el);
      setTool('select');
      setSelection([el.id]);
      changed();
    }
  }
  function cancel(evt) {
    const g = active;
    if (!g || (evt?.pointerId != null && g.pointer !== evt.pointerId)) return;
    active = null;
    stopFrame();
    cleanupPreview();
    finishCapture(g.pointer);
    if (g.begun && g.doc === getDoc()) {
      if (g.copyIds) {
        g.doc.elements = g.doc.elements.filter((e) => !g.copyIds.includes(String(e.id)));
        setSelection(g.before);
        changed();
        return;
      }
      for (const old of g.items) {
        const now = g.doc.elements.find((e) => sameId(e.id, old.id));
        if (now) Object.assign(now, old);
      }
      changed();
    }
  }
  function doubleClick(evt) {
    const id = marked(evt, 'data-element');
    if (id != null && getTool() === 'select') startEdit(id);
  }
  function keydown(evt) {
    if (evt.key === 'Escape' && active) {
      cancel();
      evt.preventDefault();
    }
  }
  const handlers = {
    pointerdown: down,
    pointermove: move,
    pointerup: end,
    pointercancel: cancel,
    lostpointercapture: cancel,
    dblclick: doubleClick,
  };
  for (const [event, fn] of Object.entries(handlers)) container.addEventListener(event, fn);
  window.addEventListener('keydown', keydown);
  return () => {
    cancel();
    for (const [event, fn] of Object.entries(handlers)) container.removeEventListener(event, fn);
    window.removeEventListener('keydown', keydown);
    container.style.touchAction = savedTouch;
    container.style.userSelect = savedSelect;
  };
}
