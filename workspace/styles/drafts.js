import {chooseStyleImage} from './style-image.js';
import {captionRequest,previewCanvas,languageForPhoto,copyFields,trackCopy} from './copy-request.js';
// Both entry points share a proof area. The editor still owns upload, billing and composition.
export function mountDrafts(dialog) {
  const get = id => document.getElementById(id);
  const fields = get('scene-fields');
  const form = get('scene-form');
  const proof = document.createElement('figure');
  proof.className = 'draft-proof';
  proof.innerHTML = `
    <div class="draft-frame">
      <div class="draft-sheet">
        <img alt="" hidden><video muted playsinline hidden></video>
        <div class="proof-type">
          <div class="proof-top"><span data-print="note"></span><span data-print="date"></span></div>
          <div class="proof-heading"><strong data-print="title"></strong><span data-print="zh"></span></div>
          <div class="proof-bottom"><span data-print="author"></span><span data-print="works"></span></div>
        </div>
      </div>
    </div>
    <figcaption><span id="proof-label"></span><button type="button" id="view-original" hidden>查看原图</button></figcaption>`;
  const rail = document.createElement('div');
  rail.className = 'draft-rail';
  rail.innerHTML = `
    <div class="draft-mast"><img src="/styles/gallery-wordmark.svg" alt="ARTNOW">
      <button id="draft-return" type="button">← 返回新建作品</button></div>
    <div class="draft-inner"></div>`;
  const inner = rail.querySelector('.draft-inner');
  const title = get('scene-title');
  const back = get('scene-back');
  // Keep the original picker header outside the rail when no form is active.
  const heading = document.createElement('h2');
  heading.id = 'draft-heading';
  inner.append(heading, form);
  dialog.append(proof, rail);
  const sheet = proof.querySelector('.draft-sheet');
  const image = sheet.querySelector('img');
  const video = sheet.querySelector('video');
  const original = get('view-original');
  const label = get('proof-label');
  const returnButton = get('draft-return');
  let url;
  function print(values) {
    for (const node of proof.querySelectorAll('[data-print]')) {
      node.textContent = values[node.dataset.print] || '';
    }
    const len = Array.from(values.title || '').reduce((n, c) => n + (/[\u3000-\u9fff]/.test(c) ? 1 : 0.65), 0);
    sheet.style.setProperty('--headline-size', Math.min(15, 91 / Math.max(len, 1)) + 'cqi');
  }
  function clearMedia() {
    if (url) URL.revokeObjectURL(url);
    url = null;
    for (const media of [image,video]) {
      media.hidden = true;
      media.removeAttribute('src');
    }
    original.hidden = true;
    original.textContent = '查看原图';
    sheet.classList.remove('with-media', 'no-copy', 'top-copy', 'dark-type');
    sheet.style.setProperty('--ratio', 16/9);
  }
  original.onclick = () => {
    original.textContent = sheet.classList.toggle('no-copy') ? '显示文案' : '查看原图';
  };
  function showMedia(source, ratio, isVideo = false, placement = {}) {
    clearMedia();
    const media = isVideo ? video : image;
    if (typeof source !== 'string') url = URL.createObjectURL(source);
    media.src = url || source;
    media.hidden = false;
    sheet.style.setProperty('--ratio', ratio);
    sheet.classList.add('with-media');
    sheet.classList.toggle('top-copy', !!placement.top);
    sheet.classList.toggle('dark-type', !!placement.dark);
    original.hidden = false;
  }
  function enter(kind, name) {
    dialog.dataset.draft = kind;
    dialog.classList.add('on-form');
    dialog.setAttribute('aria-labelledby', 'draft-heading');
    heading.textContent = name;
    get('scene-resume').hidden = true;
    get('scene-pick').hidden = true;
    rail.scrollTop = dialog.scrollTop = 0;
  }
  function exit() {
    if (!dialog.dataset.draft) return;
    clearMedia();
    cancelCaption();
    dialog.setAttribute('aria-labelledby', title.id);
    delete dialog.dataset.draft;
  }
  dialog.addEventListener('close', exit);
  new MutationObserver(() => {
    if (!dialog.classList.contains('on-form')) exit();
  }).observe(dialog,{attributes:true,attributeFilter:['class']});

  // Keep all named fields inside #scene-fields for the native create and update paths.
  function printCover() {
    const values = Object.fromEntries(new FormData(form));
    print({...values, author:[values.brand,values.brandEn,values.contact].filter(Boolean).join('  /  ')});
  }
  function resetCover() {
    clearMedia();
    label.textContent = back.hidden ? '文字预览 · 保留当前底图与版式' : '封面文字预览  /  16:9';
    get('scene-image-name').textContent = back.hidden ? '不选图片则保留原稿' : '可选，上传后按原图比例排版';
    printCover();
  }
  function cover() {
    const contact = fields.querySelector('[name=contact]')?.parentNode;
    const works = fields.querySelector('[name=works]')?.parentNode;
    if (!contact || !works || contact.closest('details')) return;
    const more = document.createElement('details');
    more.innerHTML = '<summary>联系方式与作品选录</summary>';
    more.append(contact, works);
    fields.append(more);
    const mainTitle = fields.querySelector('[name=title]');
    mainTitle.required = true;
    if (!back.hidden) {
      // A new portfolio must not attribute the work to the editor's sample author.
      for (const key of ['brand','brandEn']) fields.querySelector('[name=' + key + ']').value = '';
    }
    fields.querySelector('[name=zh]').parentNode.firstChild.textContent = '副标题';
    works.firstChild.textContent = '作品选录或小字';
    title.textContent = '作品集扉页';
    enter('cover', title.textContent);
    get('scene-about').textContent = back.hidden ? '更新文字会沿用当前版式，换图会重新排版。' : '预览仅供核对文字，生成后可在工作台调整版式。';
    returnButton.textContent = back.hidden ? '← 返回工作台' : '← 返回新建作品';
    returnButton.onclick = () => back.hidden ? get('scene-close').click() : back.click();
    resetCover();
    mainTitle.focus({preventScroll:true});
  }
  new MutationObserver(cover).observe(fields,{childList:true});
  fields.addEventListener('input', printCover);
  get('scene-image-clear').addEventListener('click', resetCover);
  get('scene-image').addEventListener('change', event => {
    const file = event.target.files[0];
    if (!file) return;
    const movie = file.type.startsWith('video/');
    const media = movie ? video : image;
    const ready = () => {
      if (get('scene-image').files[0] !== file || dialog.dataset.draft !== 'cover') return;
      const w = movie ? video.videoWidth : image.naturalWidth;
      const h = movie ? video.videoHeight : image.naturalHeight;
      sheet.style.setProperty('--ratio', w/h);
      label.textContent = '封面文字预览  /  ' + w + ' × ' + h;
    };
    media.addEventListener(movie ? 'loadedmetadata' : 'load', ready, {once:true});
    showMedia(file,16/9,movie);
  });
  const upload = dialog.querySelector('.scene-file');
  upload.tabIndex = 0;
  upload.setAttribute('role', 'button');
  upload.onkeydown = event => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      get('scene-image').click();
    }
  };
  // Reuse the same controls in the editor, including above an open style preview.
  const context = document.createElement('dialog');
  context.id = 'caption-context';
  context.className = 'opening-catalogue';
  context.setAttribute('aria-labelledby','draft-heading');
  document.body.append(context);
  function openContext() {
    context.dataset.draft = 'caption';
    context.append(proof, rail);
    heading.textContent = '看图写文案';
    context.showModal();
    rail.scrollTop = context.scrollTop = 0;
  }
  const cancelCaption = mountCaption({dialog, context, openContext, inner, returnButton, enter, label, print, showMedia});
  context.addEventListener('close', () => {
    clearMedia();
    cancelCaption();
    dialog.append(proof,rail);
    delete context.dataset.draft;
  });
}

// Prefer the quieter edge of the image for the text preview only.
function placement(photo) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 48;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(photo, 0, 0, 48, 48);
  const {data} = ctx.getImageData(0, 0, 48, 48);
  function edge(y) {
    let total = 0, squares = 0;
    const count = 48 * 14;
    for (let i = y * 48 * 4; i < (y * 48 + count) * 4; i += 4) {
      const light = .21 * data[i] + .72 * data[i+1] + .07 * data[i+2];
      total += light;
      squares += light * light;
    }
    const mean = total / count;
    return {variance: squares / count - mean * mean, dark: mean > 155};
  }
  const top = edge(0), bottom = edge(34);
  return top.variance < bottom.variance ? {...top, top:true} : bottom;
}

const demo = '/styles/plates/retro.jpg';
const example = {zh:'乘风破浪',en:'Into the Swell',lineZh:'越过浪尖，海天之间又多了一条航线。',lineEn:'Over the crest, a new course opens.'};

function mountCaption({dialog,context,openContext,inner,returnButton,enter,label,print,showMedia}) {
  const form = document.createElement('form');
  form.id = 'caption-form';
  form.hidden = true;
  form.innerHTML = `
    <p class="draft-hint">从画面里找灵感，选一组文案放到原图上。</p>
    <div class="caption-language" role="group" aria-label="文案语言">
      <button type="button" data-lang="zh">中文</button>
      <button type="button" data-lang="both">中 + 英</button>
      <button type="button" data-lang="en">英文</button>
    </div>
    <input type="file" id="caption-file" accept="image/jpeg,image/png,image/webp,image/avif" hidden>
    <div class="caption-empty">
      <button type="button" id="caption-pick">
        <svg viewBox="0 0 36 36" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M18 26V4m-8 8 8-8 8 8M4 21v10h28V21"/></svg>
        <b>上传图片</b><span>也可以拖到这里，或直接粘贴</span>
        <small>JPG、PNG、WebP、AVIF · 最大 40 MB</small>
      </button>
      <p class="photo-terms"></p><button type="button" id="caption-demo">免费试用示例图 →</button>
    </div>
    <div class="caption-tools" hidden>
      <span id="caption-name"></span>
      <button type="button" id="caption-stylize" aria-haspopup="dialog">生成风格图</button>
      <button type="button" id="caption-restore" hidden>恢复原图</button>
      <button type="button" id="caption-replace">换图</button>
      <button type="button" id="caption-previous" hidden>上一组</button>
      <button type="button" id="caption-retry">换一组</button>
    </div>
    <p role="status" id="caption-status"></p>
    <div id="caption-results" hidden>
      <div id="caption-options" role="group" aria-label="推荐文案"></div>
      <div class="caption-fields">
        <label>主标题<input name="title" required maxlength="60"></label>
        <label>中文标题<input name="zh" maxlength="8"></label>
        <label>短句<input name="note" maxlength="100" placeholder="可选"></label>
        <label>日期<input name="date" maxlength="32" placeholder="可选"></label>
      </div>
      <button type="submit" id="caption-go"><span>用这组文案排版</span><span>→</span></button>
    </div>`;
  inner.append(form);
  const $ = selector => form.querySelector(selector);
  const fileInput = $('#caption-file'), options = $('#caption-options');
  const status = $('#caption-status'), results = $('#caption-results');
  const empty = $('.caption-empty'), tools = $('.caption-tools');
  const retry = $('#caption-retry'), go = $('#caption-go');
  const {title,zh,note} = form.elements;
  const cost = document.querySelector('.scene-file .cost-chip');
  const fee = document.createElement('small');
  go.lastElementChild.before(fee);
  let file, language, candidates, selected, controller, editor, jpeg;
  let originalFile, summary;
  const stylize = $('#caption-stylize'), restore = $('#caption-restore');
  stylize.onclick = async () => {
    const source = file;
    const fields = {title:title.value, zh:zh.value};
    const choice = await chooseStyleImage({source,summary,layout:{fields}});
    if (choice && source===file) await load(choice.file,true);
  };
  restore.onclick = () => load(originalFile,true);
  function values(item) {
    return copyFields(item,language);
  }
  function refresh() {
    form.querySelectorAll('[data-lang]').forEach(b => b.setAttribute('aria-pressed', b.dataset.lang === language));
    zh.parentElement.hidden = language !== 'both';
    title.parentElement.firstChild.textContent = language === 'both' ? '英文标题' : '主标题';
    options.replaceChildren();
    for (const [i,item] of candidates.entries()) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.setAttribute('aria-pressed', i === selected);
      const v = values(item);
      btn.textContent = [v.title, v.zh].filter(Boolean).join('  /  ');
      btn.onclick = () => {
        selected = i;
        refresh();
        options.children[i].focus({preventScroll:true});
      };
      options.append(btn);
    }
    const current = values(file ? candidates[selected] || manual : example);
    title.maxLength = 60;
    zh.maxLength = 60;
    title.value = current.title;
    zh.value = current.zh;
    note.value = current.note;
    go.disabled = !current.title.trim();
    print(current);
  }
  // Keep just the last generated options for this tab. Never cache a photo or the user's edits.
  const previous = $('#caption-previous');
  let manual, alternate, other;
  const snapshot = () => ({candidates, selected, summary});
  previous.onclick = () => {
    if (!other) return;
    const current = snapshot();
    ({candidates, selected, summary} = other);
    status.textContent = summary;
    other = current;
    previous.textContent = previous.textContent === '上一组' ? '下一组' : '上一组';
    refresh();
  };
  function clearCopy() {
    alternate = false;
    other = null;
    previous.hidden = true;
    manual = {zh:'', en:'', lineZh:'', lineEn:''};
    candidates = [];
    selected = 0;
    results.hidden = true;
  }
  form.querySelectorAll('[data-lang]').forEach(button => {
    button.onclick = () => { language = button.dataset.lang; sessionStorage.setItem('artnow-photo-language',language); refresh(); };
  });
  results.oninput = () => {
    const item = candidates[selected] || manual;
    if (language !== 'en') item.zh = language === 'both' ? zh.value : title.value;
    if (language !== 'zh') item.en = title.value;
    if (language === 'en') item.lineEn = note.value;
    else item.lineZh = note.value;
    const v = values(item);
    if (options.children[selected]) options.children[selected].textContent = [v.title,v.zh].filter(Boolean).join('  /  ');
    go.disabled = !v.title.trim();
    print(v);
  };
  function begin() {
    controller?.abort();
    controller = new AbortController();
    return controller.signal;
  }
  async function analyze(reuse = false) {
    const signal = begin();
    const prior = candidates.length || title.value || zh.value || note.value ? snapshot() : null;
    const draft = !!(prior && !candidates.length);
    if (draft) prior.candidates = [{...manual}];
    stylize.disabled = restore.disabled = previous.disabled = true;
    status.textContent = '正在看图，写三组文案…';
    status.setAttribute('aria-busy','true');
    retry.disabled = true;
    if(editor.context)results.hidden = true;
    try {
      const data = await captionRequest(jpeg,signal,reuse,alternate);
      if (signal.aborted) return;
      const keep=draft || (!editor.context && !candidates.length && (title.value.trim() || note.value.trim() || zh.value.trim()));
      candidates = keep ? [manual, ...data.candidates] : data.candidates;
      selected = 0;
      summary = status.textContent = data.summary;
      if (prior) {
        other = prior;
        previous.textContent = '上一组';
        previous.hidden = false;
      }
      alternate = !alternate;
      retry.textContent = '换一组';
    } catch (e) {
      if (signal.aborted) return;
      status.textContent = e.message || '看图失败，请重试或直接填写。';
      retry.textContent = '重试';
    } finally {
      if (!signal.aborted) {
        stylize.disabled = restore.disabled = previous.disabled = retry.disabled = false;
        status.removeAttribute('aria-busy');
        results.hidden = false;
        refresh();
      }
    }
  }
  async function load(source, keepCopy=false) {
    stylize.disabled = restore.disabled = previous.disabled = go.disabled = true;
    results.hidden = true;
    const signal = begin();
    status.removeAttribute('aria-busy');
    status.textContent = '正在读取图片…';
    retry.disabled = true;
    try {
      if (typeof source === 'string') {
        const url = new URL(source, location.href);
        if (url.origin !== location.origin && !source.startsWith('data:image/')) throw Error('请使用本机图片。');
        const res = await fetch(source,{signal});
        if (!res.ok) throw Error('底图未载入，请返回后重试。');
        const blob = await res.blob();
        source = new File([blob],source === demo ? '浪尖上的船.jpg' : '当前底图',{type:blob.type});
      }
      if (!/^image\/(jpeg|png|webp|avif)$/.test(source.type)) throw Error('请使用 JPG、PNG、WebP 或 AVIF 图片。');
      if (source.size > 40*1024*1024) throw Error('请使用 40 MB 以内的图片。');
      const photo = new Image();
      const url = URL.createObjectURL(source);
      photo.src = url;
      try {
        await photo.decode();
        if (signal.aborted) return;
        const w = photo.naturalWidth, h = photo.naturalHeight;
        if (Math.min(w,h) < 64 || Math.max(w/h,h/w) > 4) throw Error('图片短边至少 64 像素，长宽比不能超过 4:1。');
        const canvas = previewCanvas(photo);
        jpeg = canvas.toDataURL('image/jpeg',.88);
        file = source;
        label.textContent = '文案预览  /  ' + w + ' × ' + h;
        showMedia(file,w/h,false,placement(canvas));
      } finally { URL.revokeObjectURL(url); }
      $('#caption-name').textContent = file.name;
      if (keepCopy) {
        restore.hidden = file===originalFile;
        status.textContent = restore.hidden ? '已恢复原图，文案保持不变。' : '已换上风格图，文案保持不变。';
        retry.disabled = false;
        other = null;
        previous.hidden = true;
        summary = '';
        results.hidden = false;
        refresh();
        return;
      }
      originalFile = file;
      summary = '';
      restore.hidden = true;
      clearCopy();
      empty.hidden = true;
      tools.hidden = false;
      refresh();
      if (!editor.context) {
        retry.textContent = '帮我想标题';
        retry.disabled = false;
        results.hidden = false;
        status.textContent = '直接填标题，或点「帮我想标题」获取候选。';
        title.focus({preventScroll:true});
      } else await analyze(true);
    } catch (e) {
      if (signal.aborted) return;
      previous.disabled = retry.disabled = false;
      status.removeAttribute('aria-busy');
      status.textContent = e instanceof DOMException ? '图片无法读取，请换一张。' : e.message;
      if (file) {
        results.hidden = false;
        refresh();
      }
    } finally {
      if (!signal.aborted) stylize.disabled = restore.disabled = false;
    }
  }
  fileInput.onchange = () => {
    if (fileInput.files[0]) load(fileInput.files[0]);
    fileInput.value = '';
  };
  $('#caption-pick').onclick = $('#caption-replace').onclick = () => fileInput.click();
  $('#caption-demo').onclick = () => {
    if (editor.context) return load(demo);
    const button = $('#caption-demo');
    button.dataset.example = 'wave';
    button.dataset.openStyles = '';
  };
  retry.onclick = () => analyze();
  dialog.addEventListener('cancel', event => {
    if (dialog.dataset.draft && dialog.classList.contains('home')) {
      event.preventDefault();
      returnButton.click();
    }
  });
  for (const type of ['dragenter','dragover','drop','paste']) {
    document.addEventListener(type, event => {
      if (document.getElementById('style-image-dialog')) return;
      if (!editor || (!context.open && dialog.dataset.draft !== 'caption')) return;
      const data = event.clipboardData || event.dataTransfer;
      if (!data?.types.includes('Files')) return;
      event.preventDefault();
      event.stopPropagation();
      if (form.inert) return;
      if (editor.source) {
        if (type === 'drop' || type === 'paste') status.textContent = '当前使用已有底图。请返回后换图。';
      } else if (data.files[0] && (type === 'drop' || type === 'paste')) load(data.files[0]);
    },true);
  }
  form.onsubmit = async event => {
    event.preventDefault();
    if (!file || !title.value.trim() || results.hidden || go.disabled) return;
    if (form.inert) return;
    const owner = editor;
    const values = {title:title.value.trim(),zh:zh.value.trim(),note:note.value.trim()};
    const track = () => {
      const entry = !owner.context ? 'home' : owner.context === '视觉风格' ? 'style' : owner.source ? 'editor' : 'upload';
      trackCopy(entry,language);
    };
    if (!owner.context) {
      track();
      owner.start(file,{...values,brand:'',date:form.elements.date.value.trim(),extras:[],emphasis:'auto',structure:'auto'});
      return;
    }
    const signal = begin();
    form.inert = true;
    returnButton.disabled = true;
    status.textContent = '正在排版…';
    try {
      await owner.start(file,values,signal);
      if (!signal.aborted) {
        track();
        context.close();
        if (owner.context === '工作台') document.getElementById('poster').focus({preventScroll:true});
      }
    } catch (err) {
      if (!signal.aborted) status.textContent = err.message || '无法排版，请缩短文案后重试。';
    } finally {
      form.inert = false;
      returnButton.disabled = false;
    }
  };
  context.addEventListener('cancel', event => {
    if (form.inert) event.preventDefault();
  });
  dialog.addEventListener('artnow:caption', event => {
    editor = event.detail;
    fee.textContent = !editor.source && cost && !cost.hidden ? cost.textContent.trim() + ' 积分' : '';
    $('.photo-terms').textContent = fee.textContent ? '用自有照片开始排版时扣 '+fee.textContent+'，选图和试写文案免费。' : '选图和试写文案免费。';
    const exampleButton=$('#caption-demo');
    if (editor.context) {
      delete exampleButton.dataset.openStyles;
      delete exampleButton.dataset.example;
      exampleButton.textContent='用示例图试试 →';
      openContext();
    } else {
      exampleButton.textContent='免费试用示例图 →';
      enter('caption', '照片起稿');
    }
    go.firstElementChild.textContent = editor.action || '开始排版';
    $('.draft-hint').textContent = editor.hint || '先选照片，标题可以自己写，也可以看图生成。';
    returnButton.textContent = '← 返回' + (editor.context || '新建作品');
    returnButton.onclick = editor.context ? () => context.close() : () => editor.back();
    stylize.hidden = !!editor.source;
    $('#caption-replace').hidden = !!editor.source;
    form.elements.date.value='';
    form.elements.date.parentElement.hidden=!!editor.context;
    language = editor.context ? languageForPhoto() : 'zh';
    clearCopy();
    tools.hidden = true;
    empty.hidden = form.hidden = false;
    status.textContent = '';
    status.removeAttribute('aria-busy');
    summary = '';
    retry.textContent = '换一组';
    if (editor.source) {
      empty.hidden = true;
      label.textContent = '正在读取底图';
      load(editor.source);
      return;
    }
    showMedia(demo, 3/4, false, {top:true, dark:true});
    label.textContent = '示例  /  浪尖上的船';
    refresh();
    $('#caption-pick').focus({preventScroll:true});
  });
  return () => {
    controller?.abort();
    file = originalFile = jpeg = editor = null;
    form.hidden = true;
    clearCopy();
  };
}
