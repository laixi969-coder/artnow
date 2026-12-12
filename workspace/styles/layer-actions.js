// Delegate mutations to the editor so the object list and canvas share history.
const paths = {
  add:'M12 5v14M5 12h14',
  undo:'M9 5 4 10l5 5M5 10h9a6 6 0 0 1 0 12',
  redo:'M15 5l5 5-5 5M19 10h-9a6 6 0 0 0 0 12',
  edit:'m15 5 4 4M4 20l5-1L21 7l-4-4L5 15Z',
  duplicate:'M9 9h11v12H9zM5 15H3V3h11v2',
  remove:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
  front:'M5 4h14M12 20V8m-5 5 5-5 5 5',
  up:'M12 20V5M6 11l6-6 6 6',
  down:'M12 4v15m-6-6 6 6 6-6',
  back:'M5 20h14M12 4v12m-5-5 5 5 5-5',
  done:'m4 12 5 5L20 6',
};
function icon(name) {
  return '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" aria-hidden="true"><path d="'+paths[name]+'"/></svg>';
}

// Estimate a short line's footprint against rendered bounds, including transforms.
function textAnchor(state,box) {
  const svg = document.querySelector('#poster svg[data-artwork]');
  const page = svg?.getBoundingClientRect();
  if (!page?.width || !page.height) return;
  const rects = Array.from(svg.querySelectorAll('[data-group]'),node=>node.getBoundingClientRect())
    .filter(r=>r.width && r.height && r.width*r.height < page.width*page.height*.95);
  const w = page.width*(box ? box.w/state.width : .4);
  const h = box ? box.h*page.height/state.height : Math.max(28/state.width,.044)*page.width*1.4;
  let best = Infinity, anchor;
  for (let row=0;row<17;row++) for (let col=0;col<11;col++) {
    const x = .05+col*.05, y = .05+row*.05;
    const left = page.left+x*page.width, top = page.top+y*page.height;
    if (top+h>page.bottom || left+w>page.right) continue;
    let score = .001*((x-.3)**2+(y-.45)**2);
    for (const r of rects) {
      const dx = Math.min(left+w,r.right+4)-Math.max(left,r.left-4);
      const dy = Math.min(top+h,r.bottom+4)-Math.max(top,r.top-4);
      if (dx>0 && dy>0) score += dx*dy;
    }
    if (score<best) {
      best = score;
      anchor = {x:x*state.width,y:y*state.height};
    }
  }
  return anchor;
}

export function mountLayerActions(studio) {
  const tree = document.getElementById('layer-tree');
  if (!tree || !studio.layerTools || document.getElementById('layer-actions')) return;
  const bar = document.createElement('div');
  bar.id = 'layer-actions';
  bar.setAttribute('role','group');
  bar.setAttribute('aria-label','图层操作');
  const buttons = {};
  function row(list) {
    const line = document.createElement('div');
    for (const [key,title,compact] of list) {
      const button = buttons[key] = document.createElement('button');
      button.type = 'button';
      button.id = 'layer-'+key;
      button.title = title;
      button.setAttribute('aria-label',title);
      button.innerHTML = (paths[key]?icon(key):'') + (compact?'':title);
      button.disabled = true;
      button.onclick = () => run(key);
      line.append(button);
    }
    bar.append(line);
  }
  row([['add','添加文字'],['multi','多选'],['undo','撤销',true],['redo','重做',true],['more','更多']]);
  row([['edit','编辑文字'],['duplicate','复制'],['remove','删除']]);
  row([['front','置于顶层',true],['up','上移一层',true],['down','下移一层',true],
    ['back','置于底层',true],['pack','编组'],['unpack','拆组']]);
  tree.before(bar);
  const multi = active=>{
    tree.toggleAttribute('data-multi',active);
    buttons.multi.setAttribute('aria-pressed',String(active));
  };
  multi(false);
  buttons.more.setAttribute('aria-expanded','false');
  buttons.more.onclick = () => {
    const open = bar.classList.toggle('expanded');
    buttons.more.setAttribute('aria-expanded',String(open));
    buttons.more.textContent = open?'收起':'更多';
  };
  document.getElementById('scene-dialog').addEventListener('close',()=>multi(false));
  const help = tree.parentElement.querySelector('.field-help');
  const state = studio.state;
  let finishing = false;
  function sync() {
    const tools = studio.layerTools();
    const {selection,text,groups,objects} = tools;
    if (!selection || !text || !objects || !groups) return;
    const picked = selection.selection().map(id=>state.groups[id]).filter(Boolean);
    const single = picked.length===1 && picked[0];
    const locked = picked.some(g=>g.locked);
    const protectedLayer = state.groundSelected || picked.some(g=>g.ground || g.underlay);
    const busy = !state.design || selection.busy || selection.zoneMode || state.loading ||
      state.generating || state.saving || state.rewriting || state.photoCopyPending ||
      state.composing || text.saving || finishing;
    const editing = !!text.open;
    const usable = !busy && !editing;
    const change = usable && !!picked.length && !locked && !protectedLayer;
    const orders = change ? objects.orders() : {};
    const label = editing ? '完成编辑' : '添加文字';
    if (buttons.add.title!==label) {
      buttons.add.title = label;
      buttons.add.setAttribute('aria-label',label);
      buttons.add.innerHTML = icon(editing?'done':'add') + label;
    }
    buttons.add.disabled = !!busy;
    buttons.multi.disabled = !usable;
    buttons.more.disabled = false;
    buttons.undo.disabled = !usable || !tools.canUndo;
    buttons.redo.disabled = !usable || !tools.canRedo;
    buttons.edit.disabled = !change || !single || single.hidden || !text.editable(single);
    buttons.duplicate.disabled = buttons.remove.disabled = !change;
    buttons.pack.disabled = !change || picked.length<2 || picked.some(g=>g.edge || g.flow || g.parent!==picked[0].parent);
    buttons.unpack.disabled = !change || !single || !groups.canUnpack(single);
    for (const dir of ['front','up','down','back']) buttons[dir].disabled = !orders[dir];
    if (help) help.textContent = editing ? '在画布输入文字，点击「完成编辑」或按 ⌘ / Ctrl + Enter。' :
      protectedLayer ? '背景和底图使用独立的图层操作。' :
      locked ? '选区包含锁定的图层，点击行末的锁解锁。' :
      single?.hidden ? '点击行末的眼睛显示图层，再编辑文字。' :
      tree.hasAttribute('data-multi') ? '已选 '+picked.length+' 个图层。轻点图层可加选或移出选区。' :
      picked.length>1 ? '已选 '+picked.length+' 个图层。复制和删除会作用于整个选区。' :
      '拖动调整顺序，双击名称可重命名。Shift 连选，⌘ / Ctrl 加选。';
    return tools;
  }

  async function run(key) {
    const tools = sync();
    if (!tools || buttons[key].disabled) return;
    const {selection,text,groups,objects} = tools;
    if (key==='multi') {
      multi(!tree.hasAttribute('data-multi'));
      sync();
      return;
    }
    multi(false);
    // Explicit changes take precedence over an in-flight auto caption.
    document.dispatchEvent(new Event('artnow:layer-edit'));
    selection.stopMotion();
    const ids = selection.selection();
    if (key==='add' && text.open) {
      finishing = true;
      sync();
      try { await text.flush(); } finally { finishing = false; schedule(); }
      return;
    }
    switch (key) {
      case 'add': text.addText('',{anchor:textAnchor(state)}); break;
      case 'edit': text.edit(ids[0]); break;
      case 'remove':
        selection.clearSelection();
        studio.deleteGroups(new Set(ids));
        studio.toast(ids.length===1?'已删除图层，可撤销。':'已删除 '+ids.length+' 个图层，可撤销。');
        break;
      case 'duplicate':
        objects.duplicate(copies=>{
          if (copies.length!==1 || !text.editable(copies[0])) return;
          const copy=copies[0], box=copy.bounds;
          if (!box || box.w>state.width*.55 || box.h>state.height*.22) return;
          const point=textAnchor(state,box);
          if (point) {
            copy.dx=point.x-box.x;
            copy.dy=point.y-box.y;
          }
        });
        break;
      case 'pack': groups.pack(); break;
      case 'unpack': groups.unpack(); break;
      case 'undo': case 'redo':
        selection.clearSelection();
        tools.history(key==='redo');
        break;
      default: objects.order(key);
    }
    schedule();
  }
  // Keep focus in the inline editor until flush has consumed its text.
  buttons.add.addEventListener('pointerdown',e=>{
    if (studio.layerTools().text?.open) e.preventDefault();
  });
  let frame;
  function schedule() {
    if (frame) return;
    frame = requestAnimationFrame(()=>{
      frame = null;
      sync();
    });
  }
  const watcher = new MutationObserver(schedule);
  watcher.observe(tree,{childList:true});
  watcher.observe(document.getElementById('add-text'),{attributes:true,attributeFilter:['disabled']});
  document.addEventListener('pianke-selection',schedule);
  document.addEventListener('focusin',schedule);
  document.addEventListener('focusout',schedule);
  document.addEventListener('click',e=>{
    if (e.target.closest('#desk-tab-layers')) schedule();
  });
  schedule();
}
