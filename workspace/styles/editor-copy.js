import { autoCopy, trackCopy } from './copy-request.js';
import { prepareLayerSwap } from './keep-layers.js';
// Explicit selection and automatic background changes both use the native layer editor.
export function openImageCopy(detail) {
  document.getElementById('scene-dialog').dispatchEvent(new CustomEvent('artnow:caption',{detail}));
}

export function mountEditorCopy(editor) {
  const studio = editor.studio;
  const state = studio.state;
  const get = id => document.getElementById(id);
  const action = document.createElement('button');
  action.type = 'button';
  action.id = 'write-photo';
  action.className = 'button secondary';
  action.setAttribute('aria-haspopup','dialog');
  action.textContent = '看图写文案';
  const edit = action.cloneNode(false);
  edit.id = 'edit-photo-words';
  edit.removeAttribute('aria-haspopup');
  edit.textContent = '编辑文字图层';
  edit.setAttribute('aria-controls','editor');
  edit.setAttribute('aria-expanded','false');
  edit.onclick = () => {
    cancelAuto();
    const panel = get('editor');
    const show = !panel.classList.contains('photo-editing');
    panel.classList.toggle('photo-editing',show);
    edit.setAttribute('aria-expanded',String(show));
    if(show) {
      edit.after(panel);
      const title = get('copy-title');
      title.focus({preventScroll:true});
      panel.scrollIntoView({block:'nearest'});
    } else get('panel-copy').append(panel);
  };
  for(const [key,label] of [['title','主标题'],['zh','中文副标题'],['note','短句']]) {
    const field = get('copy-'+key);
    const header = field.closest('.copy-field')?.querySelector('.field-head');
    if(!header) continue;
    header.querySelector('label').textContent=label;
    const add = header.querySelector('.field-add');
    if (add) {
      add.title = '添加一组'+label;
      add.setAttribute('aria-label',add.title);
    }
  }
  const restyle = action.cloneNode(false);
  restyle.id = 'style-photo';
  restyle.textContent = '生成风格图';
  restyle.dataset.openStyles = restyle.dataset.restyle = '';
  restyle.onclick = cancelAuto;
  get('import-open').before(edit, action, restyle);
  const upload = document.createElement('button');
  upload.type = 'button';
  upload.className = 'pop-action';
  upload.id = 'upload-photo-copy';
  upload.innerHTML = '<b>上传图片并写文案</b><small>先选文案，再用新图排版</small>';
  const price = get('upload-own-background').querySelector('.cost-chip');
  if (price) upload.querySelector('b').append(' ',price.cloneNode(true));
  get('upload-own-background').after(upload);
  const hint = document.createElement('button');
  hint.type = 'button';
  hint.id = 'write-photo-hint';
  hint.textContent = '用这张图写文案 →';
  hint.hidden = true;
  let lastApplied, job;
  function currentImage() {
    const stats = state.design?.stats;
    if (stats && Object.hasOwn(stats,'styleSource')) {
      return stats.styleSource === 'sample' ? null : stats.styleSource;
    }
    return state.blank ? null : state.image;
  }
  function sync() {
    if (!hint.isConnected) document.querySelector('.desk-plate-label')?.append(hint);
    const ready = state.design && !state.design.referenceLayout && !state.video;
    action.hidden = upload.hidden = !ready;
    restyle.hidden = edit.hidden = !ready || !currentImage();
    if (edit.hidden && get('editor').classList.contains('photo-editing')) {
      get('editor').classList.remove('photo-editing');
      get('panel-copy').append(get('editor'));
      edit.setAttribute('aria-expanded','false');
    }
    restyle.disabled = edit.disabled = action.disabled = upload.disabled = hint.disabled = !!(state.loading || state.generating ||
      state.saving || state.rewriting || state.photoCopyPending);
    hint.hidden = !ready || !currentImage() || state.ground?.detached;
    hint.textContent = job ? '正在写文案 · 取消' : lastApplied && state.design === lastApplied ? '← 返回上一稿' : '用这张图写文案 →';
    const zoneButton=get('zone-draw');
    if (zoneButton) {
      const people=state.zones?.some(z=>z.auto && z.id?.startsWith('person-'));
      zoneButton.title=people ? '已识别人物，可补画避让区' : '画避让区';
    }
    action.title = currentImage() ? '用当前底图推荐文案' : '上传一张图，先挑文案再排版';
  }
  const watcher = new MutationObserver(sync);
  watcher.observe(get('poster'),{childList:true});
  watcher.observe(get('upload'),{attributes:true,attributeFilter:['disabled']});
  watcher.observe(get('work-save'),{attributes:true,attributeFilter:['disabled']});
  sync();

  async function compose(copy,owned,signal,valid) {
    const original = state.design;
    const body = studio.composeBody(copy,{exact:true,keepStyle:true,seed:original.seed});
    body.settings.owned = owned;
    body.settings.addLines = false;
    delete body.deck;
    // composeBody may share the manuscript with the current page. Suppress
    // manual lines only in the request; adopt the original editable copy.
    body.copy = structuredClone(body.copy);
    const layerSwap = prepareLayerSwap(state,body);
    const result = await studio.requestDrafts('compose',body,{name:'artnow-caption',n:Date.now()});
    if (signal.aborted) return;
    if (!valid() || state.design !== original) throw Error('原稿刚刚发生变化，请重新打开看图写文案。');
    if (!result.drafts?.length) throw Error('文字排不下，请缩短后重试。');
    const next = {...studio.snapshot(),copyOwned:owned};
    const design = layerSwap?.resolve(result) ?? result.drafts[0].design;
    studio.adopt(design,copy,null,next,false,{layerSwap});
    lastApplied = state.design;
    studio.ownWords('caption');
    sync();
  }

  const normal = get('upload-own-background').querySelector('small');
  if (normal) normal.dataset.text = normal.textContent = '换图后自动写入文字图层，可修改、删除或恢复';
  upload.querySelector('b').firstChild.textContent = '先挑文案再换图 ';
  function cancelAuto() {
    job?.abort();
    job = null;
    sync();
  }
  document.addEventListener('artnow:layer-edit',cancelAuto);
  // A user edit, a new background or an explicit choice takes priority over pending inference.
  document.addEventListener('input',event=>{
    if(job && !event.target.closest('dialog')) cancelAuto();
  },true);
  document.addEventListener('artnow:background',async()=>{
    cancelAuto();
    const source = currentImage();
    if(!source || !state.design || state.design.referenceLayout || state.video) return;
    const task = job = new AbortController();
    const before = state.design, photo = state.photoId, work = editor.identity();
    const signature = () => JSON.stringify([state.copy,state.groups,state.removed,state.owned]);
    const baseline = signature();
    const valid = () => !task.signal.aborted && photo===state.photoId && state.design===before &&
      work===editor.identity() && !state.loading && !state.generating && !state.rewriting &&
      !state.composing && !document.querySelector('dialog[open]') && signature()===baseline;
    sync();
    try {
      const draft = await autoCopy(source,task.signal);
      if (!valid()) return;
      const copy = {...state.copy,...draft.values};
      if (!state.owned.includes('brand') && !state.scene) copy.brand = '';
      const owned = [...new Set([...state.owned,...Object.keys(draft.values)])];
      await compose(copy,owned,task.signal,valid);
      if (task.signal.aborted) return;
      trackCopy('background',draft.language,true);
      const fit=state.design?.stats?.peopleFit;
      const tip=fit==='body'?'文字已避开检测到的人物':'';
      studio.toast(tip || '已写入文案，可在图层里修改或删除');
    } catch(error) {
      if(valid()) studio.toast(error.message || '图片已换好，可点「看图写文案」重试。');
    } finally {
      if(job===task) { job=null;sync(); }
    }
  });

  async function open(chooseFile) {
    cancelAuto();
    await studio.flushCaption();
    const source = !chooseFile && currentImage();
    const work = editor.identity();
    const photo = state.photoId;
    const valid = () => editor.identity() === work && state.photoId === photo;
    if (!valid()) return;
    openImageCopy({
      context:'工作台', source,
      action:source ? '排成新一稿' : '用新图和文案排版',
      hint:source ? '沿用当前底图，替换标题、副标题和短句。原稿可在「上一稿」找回。'
        : '选好文案后换上新底图。署名和日期会保留。',
      async start(file, values, signal) {
        if (!valid() || state.loading || state.generating || state.composing) throw Error('画布已变化，请返回工作台重试。');
        const copy = {...state.copy,...values};
        if (copy.brand === 'IMAGE STUDIES' && !state.owned.includes('brand')) copy.brand = '';
        const owned = [...new Set([...state.owned,...Object.keys(values)])];
        if (!source) {
          if (!await studio.leaveFor(()=>{})) throw Error('原稿已保留。可以继续挑选文案，或返回工作台。');
          if (signal.aborted || state.photoId !== photo) return;
          await studio.upload(file,{scene:{scene:state.scene,copy,owned},written:true});
          if (state.photoId === photo) throw Error('图片未能应用，请换图后重试。');
          return;
        }
        await compose(copy,owned,signal,valid);
      },
    });
  }
  action.onclick = () => open(false);
  hint.onclick = () => {
    if (job) cancelAuto();
    else if (lastApplied && state.design === lastApplied) studio.previousCaption();
    else open(false);
  };
  upload.onclick = () => {
    if (!get('background-pop').hidden) get('upload').click();
    open(true);
  };
}
