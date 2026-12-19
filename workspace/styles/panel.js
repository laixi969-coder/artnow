import {mountDelivery,track} from './delivery.js';
import { mountLayerActions } from './layer-actions.js';
import { mountFontSamples } from './font-samples.js';
import { mountEditorCopy } from './editor-copy.js';
import { mountComposer } from './app.js';
import { cards } from './cards.js';

export function mountStylePanel(editor) {
  if (document.getElementById('canvas-style-panel')) return;
  const dialog = document.createElement('dialog');
  dialog.id = 'canvas-style-panel';
  dialog.setAttribute('aria-label', '视觉风格');
  const shell = document.createElement('div');
  shell.toggleAttribute('data-gallery', /^\/workspace\/?$/.test(location.pathname));
  dialog.append(shell);
  document.body.append(dialog);
  const root = shell.attachShadow({ mode: 'open' });
  const css = document.createElement('link');
  css.rel = 'stylesheet';
  css.href = '/styles/dock.css';
  document.head.append(css);
  const overlay = document.createElement('div');
  overlay.className = 'style-canvas-preview';
  overlay.hidden = true;
  overlay.setAttribute('aria-hidden', 'true');
  document.body.append(overlay);
  let composer,
    workId,
    pending,
    applying = false,
    generation = 0,
    panelButton,
    beforeApply,
    appliedPhoto,
    appliedWork;
  const liveArt = () => document.querySelector('#poster svg[data-artwork]');
  function clear() {
    overlay.replaceChildren();
    overlay.hidden = true;
  }
  function position() {
    if (!dialog.open) return;
    const rect = liveArt()?.getBoundingClientRect();
    const left = rect?.left || 0,
      right = rect ? innerWidth - rect.right : 0;
    const dock =
      rect?.width > 10 &&
      rect?.height > 10 &&
      innerWidth >= 790 &&
      Math.max(left, right) > 260;
    dialog.toggleAttribute('data-docked', !!dock);
    shell.toggleAttribute('data-docked', !!dock);
    if (dock) {
      const width = Math.min(350, Math.max(left, right) - 18);
      dialog.style.setProperty('--dock-width', width + 'px');
      dialog.style.setProperty(
        '--dock-left',
        (left >= right
          ? Math.max(6, rect.left - width - 10)
          : Math.min(innerWidth - width - 6, rect.right + 10)) + 'px',
      );
      Object.assign(overlay.style, {
        left: rect.left + 'px',
        top: rect.top + 'px',
        width: rect.width + 'px',
        height: rect.height + 'px',
      });
    }
    const stage = root.getElementById('stage');
    const preview = overlay.firstElementChild || stage?.firstElementChild;
    if (preview && stage) {
      const parent = dock ? overlay : stage;
      if (preview.parentNode !== parent) parent.replaceChildren(preview);
      overlay.hidden = !dock;
    }
  }
  async function apply(page, restore = false) {
    if (applying) return;
    applying = true;
    const ticket = generation;
    try {
      const prior = editor.current();
      await editor.apply(
        page,
        () =>
          dialog.open && ticket === generation && editor.identity() === workId,
      );
      beforeApply = restore ? null : prior;
      appliedPhoto = editor.current()?.photoId;
      appliedWork = editor.identity();
      if(!restore)track('adopt',{style:page.design?.signature?.styleId,pick:page.design?.stats?.adopted||0});
      dialog.close();
    } finally {
      applying = false;
    }
  }
  let flow;
  async function optimize(draft) {
    try {
      const {mountFlow} = await import('./design-flow.js');
      flow ??= mountFlow(editor, apply);
      await flow(draft);
    } catch (error) {
      if (draft?.result) root.getElementById('status').textContent=error.message;
      else editor.studio.toast(error.message);
    }
  }
  async function open(button) {
    if (dialog.open) return;
    // A blur can start a pending font load. Wait for the live layer and manuscript
    // before copying either into the comparison sheet.
    const identity = editor.identity();
    const studio = editor.studio;
    if (studio?.state.design) {
      const text = studio.layerTools?.().text;
      if (text && !await text.flush()) return;
      await studio.flushCaption();
      if (dialog.open || identity !== editor.identity()) return;
    }
    panelButton = button;
    workId = identity;
    const source = editor.current();
    dialog.showModal();
    position();
    const ticket = ++generation;
    try {
      if (!pending)
        pending = fetch('/styles/panel.html')
          .then((r) => {
            if (!r.ok) throw Error('风格面板未载入');
            return r.text();
          })
          .then((html) => {
            root.innerHTML = html;
            const cancel = () => {
              if (!applying) dialog.close();
            };
            root.getElementById('close').onclick = cancel;
            root.getElementById('dismiss').onclick = cancel;
            root.getElementById('restore').onclick = async () => {
              try {
                if (beforeApply) await apply(beforeApply, true);
              } catch (error) {
                root.getElementById('status').textContent = error.message;
              }
            };
            composer = mountComposer(root, {
              apply,
              optimize,
              clear,
              preview(canvas, stage) {
                clear();
                stage.replaceChildren(canvas);
                position();
              },
            });
          })
          .catch((e) => {
            pending = null;
            throw e;
          });
      await pending;
      if (ticket !== generation || !dialog.open) return;
      root.getElementById('restore').hidden =
        !beforeApply ||
        workId !== appliedWork ||
        !appliedPhoto ||
        source?.photoId !== appliedPhoto;
      root.querySelector('.style-scroll').scrollTop = 0;
      root.querySelector('.options').open = false;
      await composer.start(source, button?.dataset.style, button?.dataset);
      if (!dialog.open || ticket!==generation) return;
      if(!button?.hasAttribute('data-words')) root.getElementById('close').focus({ preventScroll: true });
      if (button?.hasAttribute('data-restyle') && !await composer.restyle() && ticket===generation)
        dialog.close();
    } catch (e) {
      dialog.close();
      console.error(e);
    }
  }
  for (const [location, label] of [
    [document.querySelector('#panel-layout .editor-panel'), '视觉风格'],
    [document.querySelector('#scene-pick'), '浏览 20 种风格'],
  ]) {
    if (!location) continue;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'button secondary canvas-style-trigger';
    button.textContent = label;
    button.setAttribute('data-open-styles', '');
    button.setAttribute('aria-haspopup', 'dialog');
    if (location.id === 'scene-pick') location.after(button);
    else location.prepend(button);
  }
  if (/^\/workspace\/?$/.test(location.pathname)) {
    if (editor.studio) {
      mountDelivery(editor);
      mountEditorCopy(editor);
      mountLayerActions(editor.studio);
      mountFontSamples(editor.studio);
      for (const [selector,label,method] of [
        ['#panel-layout .editor-panel','优化排版',''],
        ['#layer-actions','文字层排样','editable_type'],
      ]) {
        const location=document.querySelector(selector);
        if (!location) continue;
        const button=document.createElement('button');
        button.type='button';
        button.className='button secondary';
        button.id=method?'canvas-typeset':'canvas-optimize';
        button.setAttribute('aria-haspopup','dialog');
        button.textContent=label;
        button.onclick=()=>optimize(method?{method}:undefined);
        if (method) location.before(button);
        else location.prepend(button);
      }
    }
    const shelf = document.createElement('section');
    shelf.className = 'desk-style-shelf';
    shelf.setAttribute('aria-label', '风格样本');
    shelf.innerHTML = '<header><h2>风格样本</h2><button type="button" data-open-styles aria-haspopup="dialog">全部 ' + Object.keys(cards).length + '</button></header>';
    const row = document.createElement('div');
    for (const [id, label] of [['editorial','极简编辑'], ['tactile','触感材质'], ['surreal','数字超现实']]) {
      const tile = document.createElement('button');
      tile.type = 'button';
      tile.dataset.openStyles = '';
      tile.dataset.style = id;
      tile.setAttribute('aria-label', '预览' + cards[id].name);
      tile.setAttribute('aria-haspopup', 'dialog');
      tile.innerHTML = '<img src="/styles/previews/' + id + '.jpg" alt=""><span>' + label + '</span>';
      row.append(tile);
    }
    shelf.append(row);
    const restyle = document.getElementById('style-photo');
    if (restyle) shelf.append(restyle);
    document.querySelector('#panel-layout .editor-panel')?.prepend(shelf);
  }
  document.addEventListener('click', (event) => {
    const btn = event.target.closest('[data-open-styles],[data-words],[data-example]');
    if (btn) {
      event.preventDefault();
      open(btn);
    }
  });
  dialog.addEventListener('cancel', (event) => {
    if (applying) event.preventDefault();
  });
  dialog.addEventListener('close', () => {
    if (dialog.open) return;
    generation++;
    composer?.cancel();
    clear();
    panelButton?.focus({ preventScroll: true });
  });
  window.addEventListener('resize', position);
  document.addEventListener('scroll', position, true);
  if (location.hash === '#styles') {
    const scene = document.getElementById('scene-dialog');
    const openFromHome = () => open(scene?.querySelector('[data-open-styles]'));
    if (scene && !scene.open) {
      const ready = new MutationObserver(() => {
        if (!scene.open) return;
        ready.disconnect();
        openFromHome();
      });
      ready.observe(scene, { attributes: true, attributeFilter: ['open'] });
    } else {
      openFromHome();
    }
  }
}
