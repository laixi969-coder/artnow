import { mountEditingDesk } from '/styles/editing-desk.js';
import { mountOpening } from '/styles/opening.js';
// A presentation layer for the local editorial view. The original editor owns project state and every file action.
const byId = id => document.getElementById(id);

// Drafts and the open canvas belong to the identity loaded at startup.
new BroadcastChannel('artnow-account').onmessage = ({data:email}) => {
  if (byId('account-settings-name')?.textContent !== email) location.reload();
};

function mount() {
  const canvas = document.querySelector('.canvas-side');
  const sourceName = byId('project-name');
  if (!canvas || !sourceName || byId('desk-bar')) return;
  document.documentElement.classList.add('desk-refined');
  const homeLink = document.querySelector('.nav-brand a');
  if (homeLink) homeLink.href = '/workspace/';
  for (const logo of document.querySelectorAll('.nav-brand .brand-logo, .home-logo')) {
    if (logo.tagName === 'IMG') logo.src = '/styles/gallery-wordmark.svg';
  }
  mountOpening(byId('scene-dialog'));
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', '#35242f');
  const bar = document.createElement('header');
  bar.id = 'desk-bar';
  bar.setAttribute('aria-label', '当前作品');
  bar.innerHTML = `
    <div class="desk-document">
      <span class="desk-sheet-icon" aria-hidden="true"></span>
      <div class="desk-document-text">
        <input id="desk-name" type="text" maxlength="40" aria-label="作品名称" autocomplete="off" spellcheck="false" placeholder="未命名作品">
        <span id="desk-status" role="status"></span>
      </div>
    </div>
    <div class="desk-bar-actions">
      <button type="button" class="desk-styles-link" aria-haspopup="dialog" aria-controls="canvas-style-panel" data-open-styles>视觉风格</button>
      <button id="desk-focus" type="button" aria-pressed="false" aria-label="专注画布" title="专注画布">
        <span class="desk-focus-icon" aria-hidden="true"></span><span class="desk-focus-word">专注画布</span><span class="desk-focus-short" aria-hidden="true">专注</span>
      </button>
      <button id="desk-project" type="button" aria-haspopup="dialog" aria-controls="desk-file" aria-expanded="false">
        <span data-desk-glyph="work-list"></span><span>项目</span><i class="desk-caret" aria-hidden="true"></i>
      </button>
    </div>`;
  const dialog = document.createElement('dialog');
  dialog.id = 'desk-file';
  dialog.setAttribute('aria-labelledby', 'desk-file-title');
  dialog.innerHTML = `
    <div class="desk-dialog-heading"><h2 id="desk-file-title">项目与分享</h2>
      <button type="button" id="desk-close" aria-label="关闭项目菜单" title="关闭"><span aria-hidden="true">×</span></button></div>
    <div class="desk-dialog-body">
      <div class="desk-file-actions">
        <button type="button" data-native="work-list"><span data-desk-glyph="work-list"></span>我的项目</button>
        <button type="button" data-native="project-import"><span data-desk-glyph="project-import"></span>导入工程</button>
        <button type="button" data-native="project-export"><span data-desk-glyph="project-export"></span>导出工程</button>
      </div>
      <section class="desk-mobile-exports" aria-labelledby="desk-exports-title">
        <h3 id="desk-exports-title">导出画面</h3>
        <div><button type="button" data-native="export-pdf">PDF<span data-cost-from="export-pdf" hidden></span></button>
          <button type="button" data-native="export-psd">PSD<span data-cost-from="export-psd" hidden></span></button>
          <button type="button" data-native="export-svg">SVG<span data-cost-from="export-svg" hidden></span></button></div>
      </section>
      <section class="desk-sharing" aria-labelledby="desk-share-title">
        <h3 id="desk-share-title">只读分享</h3>
        <p>打开链接的人可以查看这张海报及其名称。</p>
        <button id="desk-share" class="desk-share-action" type="button"><span id="desk-share-label">生成分享链接</span><span data-cost-from="share-create" hidden></span></button>
        <div id="desk-link" hidden>
          <label for="desk-url">分享链接</label>
          <div class="desk-link-field"><input id="desk-url" aria-label="分享链接" type="text" readonly spellcheck="false">
            <button id="desk-copy" type="button">复制</button></div>
          <button id="desk-revoke" class="desk-revoke" type="button">撤回链接</button>
        </div>
        <span id="desk-share-message" class="desk-sr" role="status"></span>
      </section>
    </div>`;
  canvas.prepend(bar);
  mountEditingDesk(bar);
  document.body.append(dialog);
  const poster = byId('poster');
  const label = document.createElement('div');
  label.className = 'desk-plate-label';
  label.innerHTML = '<span class="desk-plate-size"></span><span class="desk-browse-hint"><kbd>←</kbd> 上一稿　<kbd>→</kbd> 下一稿或抽卡</span>';
  canvas.querySelector('.preview-area').after(label);
  const updateFormat = () => {
    const bounds = poster.querySelector('svg[data-artwork]')?.viewBox.baseVal;
    label.hidden = !bounds?.width;
    if (bounds?.width) label.firstElementChild.textContent = bounds.width + ' × ' + bounds.height + ' px';
  };
  new MutationObserver(updateFormat).observe(poster, {childList:true, subtree:true, attributes:true, attributeFilter:['viewBox']});
  updateFormat();
  for (const holder of document.querySelectorAll('[data-desk-glyph]')) {
    const icon = byId(holder.dataset.deskGlyph)?.querySelector('svg')?.cloneNode(true);
    if (icon) { icon.setAttribute('aria-hidden', 'true'); holder.replaceWith(icon); }
  }
  const skip = document.createElement('a');
  skip.id = 'desk-skip';
  skip.href = '#poster';
  skip.textContent = '跳到画布';
  skip.addEventListener('click', event => { event.preventDefault(); byId('poster').focus({preventScroll:true}); });
  document.body.prepend(skip);

  const name = byId('desk-name'), status = byId('desk-status');
  const originalUrl = byId('share-url'), url = byId('desk-url');
  const share = byId('desk-share'), menu = byId('desk-project'), focus = byId('desk-focus');
  const save = byId('work-save'), saved = byId('work-status'), activity = byId('operation-status');
  let previousLink, nameAtFocus, syncPending = false;
  const originalAction = id => {
    const control = byId(id);
    if (control && !control.disabled) control.click();
  };
  function sync() {
    syncPending = false;
    if (document.activeElement !== name && name.value !== sourceName.value) name.value = sourceName.value;
    name.disabled = sourceName.disabled;
    const active = activity && !activity.hidden ? activity.textContent.trim() : '';
    const dirty = save.classList.contains('dirty');
    const persisted = !saved.hidden && Boolean(saved.textContent.trim());
    const message = active.includes('保存') ? '正在保存' : dirty ? '有未保存修改' : persisted ? '已保存' : '尚未保存';
    if (status.textContent !== message) status.textContent = message;
    status.dataset.state = dirty ? 'dirty' : persisted ? 'saved' : 'new';
    const link = originalUrl.value;
    if (url.value !== link) url.value = link;
    byId('desk-link').hidden = !link;
    share.disabled = byId('share-create').disabled;
    byId('desk-share-label').textContent = link ? '更新分享链接' : '生成分享链接';
    byId('desk-revoke').disabled = !link || byId('share-revoke').disabled;
    byId('desk-copy').disabled = !link || byId('share-copy').disabled;
    for (const action of dialog.querySelectorAll('[data-native]')) action.disabled = byId(action.dataset.native).disabled;
    for (const cost of dialog.querySelectorAll('[data-cost-from]')) {
      const controlId = cost.dataset.costFrom;
      // The original share controller replaces its button contents when a link changes.
      // Its credits dialog retains the currently loaded price list.
      const rowName = controlId === 'share-create' ? '分享链接' : '导出矢量';
      const priceRow = [...byId('credits-costs').children].find(row=>row.querySelector('span')?.textContent===rowName);
      const source = byId(controlId).querySelector('.cost-chip') || priceRow?.querySelector('b');
      const amount = source?.textContent.trim();
      cost.hidden = !amount || amount==='0' || source.hidden;
      if (!cost.hidden) cost.textContent = amount + ' 积分';
    }
    if (previousLink !== undefined && previousLink !== link) {
      byId('desk-share-message').textContent = link ? '分享链接已生成' : '分享链接已撤回';
    }
    previousLink = link;
  }
  function scheduleSync() {
    if (!syncPending) { syncPending = true; queueMicrotask(sync); }
  }
  // The shipped editor assigns .value when it opens or saves a project. DOM mutation
  // observers cannot see a form control's value property. Only observe the two source
  // fields, delegating reads and writes to the native input implementation.
  const nativeValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
  for (const field of [sourceName, originalUrl]) {
    Object.defineProperty(field, 'value', { configurable:true, enumerable:nativeValue.enumerable,
      get() { return nativeValue.get.call(this); },
      set(value) { nativeValue.set.call(this, value); scheduleSync(); }
    });
    field.addEventListener('input', scheduleSync);
    field.addEventListener('change', scheduleSync);
  }
  const changes = new MutationObserver(scheduleSync);
  const delegated = [...dialog.querySelectorAll('[data-native]')].map(b=>byId(b.dataset.native));
  for (const control of [save,saved,activity,sourceName,byId('share-create'),byId('share-link'),byId('share-copy'),
      byId('share-revoke'),byId('credits-costs'),...delegated].filter(Boolean)) {
    changes.observe(control, {attributes:true,childList:true,characterData:true,subtree:true});
  }
  name.addEventListener('focus', () => { nameAtFocus = sourceName.value; });
  name.addEventListener('input', () => {
    sourceName.value = name.value;
    sourceName.dispatchEvent(new Event('input',{bubbles:true}));
  });
  name.addEventListener('change', () => {
    if (name.value !== sourceName.value) sourceName.value = name.value;
    if (nameAtFocus !== name.value) {
      sourceName.dispatchEvent(new Event('change',{bubbles:true}));
      nameAtFocus = name.value;
    }
  });
  name.addEventListener('keydown', event => {
    if (event.isComposing) return;
    if (event.key === 'Enter') {event.preventDefault();event.stopPropagation();name.blur();}
  });
  function focusMode(enabled) {
    document.body.classList.toggle('focus-canvas',enabled);
    focus.setAttribute('aria-pressed',String(enabled));
    const label = enabled ? '退出专注' : '专注画布';
    focus.setAttribute('aria-label',label);
    focus.title = enabled ? '退出专注（Esc）' : label;
    focus.querySelector('.desk-focus-word').textContent = label;
    focus.querySelector('.desk-focus-short').textContent = enabled ? '退出' : '专注';
    requestAnimationFrame(()=>window.dispatchEvent(new Event('resize')));
  }
  focus.addEventListener('click',()=>focusMode(!document.body.classList.contains('focus-canvas')));
  document.addEventListener('keydown',event=>{
    if(event.key==='Escape' && !document.querySelector('dialog[open]') && document.body.classList.contains('focus-canvas')) {
      event.preventDefault();event.stopPropagation();focusMode(false);focus.focus({preventScroll:true});
    }
  },true);
  menu.addEventListener('click',()=>{
    sync();
    if (!dialog.open) dialog.showModal();
    menu.setAttribute('aria-expanded','true');
    byId('desk-close').focus({preventScroll:true});
  });
  byId('desk-close').addEventListener('click',()=>dialog.close());
  dialog.addEventListener('close',()=>{
    menu.setAttribute('aria-expanded','false');
    if (!document.querySelector('dialog[open]')) menu.focus({preventScroll:true});
  });
  dialog.addEventListener('click',event=>{
    if(event.target===dialog){
      const r=dialog.getBoundingClientRect();
      if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom) dialog.close();
    }
  });
  dialog.querySelectorAll('[data-native]').forEach(button=>button.addEventListener('click',()=>{
    dialog.close();
    originalAction(button.dataset.native);
  }));
  share.addEventListener('click',()=>originalAction('share-create'));
  byId('desk-revoke').addEventListener('click',()=>originalAction('share-revoke'));
  byId('desk-copy').addEventListener('click',()=>{url.select();originalAction('share-copy');});
  sync();
  const staged = /^#style-project=([a-f0-9-]{36})$/.exec(location.hash);
  if (staged) importStyleProject(staged[1]).catch(error => {
    status.textContent = error.message;
  });
}

async function importStyleProject(key) {
  const {stagedProject} = await import('/styles/handoff.js');
  const project = await stagedProject(key);
  if (!project) throw Error('请回到风格打样重新打开工程。');
  const input = byId('project-file');
  for (let n = 0; !input?.onchange && n < 160; n++) await new Promise(resolve => setTimeout(resolve, 75));
  if (!input?.onchange) throw Error('工作台尚未准备好，请刷新。');
  const files = new DataTransfer();
  files.items.add(new File([JSON.stringify(project)], project.title + '.pianke.json', {type:'application/json'}));
  input.files = files.files;
  input.dispatchEvent(new Event('change', {bubbles:true}));
  for (let n = 0; n < 400; n++) {
    if (byId('project-name').value === project.title && !document.body.classList.contains('home')) {
      history.replaceState(null, '', location.pathname + location.search);
      await stagedProject(key, true);
      return;
    }
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  throw Error('工程尚未打开。可回到风格打样下载工程后导入。');
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount, {once:true});
else mount();
