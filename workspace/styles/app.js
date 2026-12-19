import {track} from './delivery.js';
import {formats} from './choices.js';
import { mountSeries } from './series.js';
import { examples } from './examples.js';
import { posterNotes } from './poster-review.js';
import {chooseStyleImage} from './style-image.js';
import { autoCopy, trackCopy } from './copy-request.js';
import { openImageCopy } from './editor-copy.js';
import { chosenColors } from './palette.js';
import { cards, defaultBrief } from './cards.js';
import { compositionOptions } from './directions.js';
import { proofBoard } from './proof-board.js';
import { fixedLayers } from './proof-layers.js';
import { mountLibrary } from './style-library.js';
import { palette } from './reference-style.js';
import { renderStyle } from './render.js';
export function mountComposer(root, hooks) {
  const el = (id) => root.getElementById(id),
    fields = ['title', 'zh', 'brand', 'note', 'date'];
  let refreshTimer, logo;
  mountSeries(root,async()=>settings(await protectedLayers),download);
  el('kit-logo').onchange=async e=>{
    const file=e.target.files[0];
    if(!file)return;
    try{
      const image=await createImageBitmap(file);
      const scale=Math.min(1,300/image.width,160/image.height);
      const canvas=document.createElement('canvas');
      canvas.width=Math.max(1,image.width*scale);
      canvas.height=Math.max(1,image.height*scale);
      canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);
      image.close();
      logo=canvas.toDataURL();
      el('kit-sign').checked=true;
      generate();
    }catch{message('无法读取标志图片，请重选。',true)}
  };
  el('kit-clear').onclick=()=>{logo=null;el('kit-logo').value='';generate()};
  const quick=el('quick-title');
  let originalFormat;
  el('purpose').onchange=()=>{
    const size=formats.find(f=>f.id===el('purpose').value)||originalFormat;
    el('width').value=size.width;
    el('height').value=size.height;
    generate();
  };
  quick.oninput=()=>{
    el('title').value=quick.value;
    el('title').dispatchEvent(new Event('input',{bubbles:true}));
  };
  el('title').addEventListener('input',()=>{quick.value=el('title').value});
  el('edit-brief').onclick=()=>{
    root.querySelector('.options').open=true;
    el('title').focus();
    el('title').scrollIntoView({block:'center'});
  };
  el('show-all').onclick=()=>{
    const expanded=el('styles').classList.toggle('expanded');
    el('show-all').setAttribute('aria-expanded',expanded);
    el('show-all').textContent=expanded?'收起风格 ↑':'全部 20 种风格 ↓';
  };
  const params = new URLSearchParams(location.search);
  let style = Object.hasOwn(cards, params.get('style')) ? params.get('style') : 'editorial';
  let generation = 0,
    current = null,
    upload = null,
    additional = [],
    projectName = '',
    sourceProject = null;
  let sourceLayout,
    sourceGroups,
    colors = {},
    textColor = null;
  const composition = el('composition');
  const typeStyle = el('type-style');
  for (const [id,card] of Object.entries(cards)) typeStyle.add(new Option(card.name,id));
  typeStyle.onchange = generate;
  for (const [value, label] of compositionOptions) composition.add(new Option(label, value));
  let chosenDraw, plateDraw, placements, protectedLayers;
  function resetDraw() {
    chosenDraw=plateDraw=placements=undefined;
  }
  composition.onchange = () => {resetDraw(); generate();};
  const avoid = el('avoid-people'), note = el('people-note');
  avoid.onchange = generate;
  const colorKeys = ['paper', 'ink', 'accent'];
  for (const key of colorKeys) {
    el('style-' + key).addEventListener('input', (event) => {
      colors[key] = event.target.value.toUpperCase();
      if (key === 'ink') textColor = { mode: 'custom', hex: colors.ink, alpha: textColor?.alpha ?? 1 };
      generate();
    });
  }
  el('palette-reset').onclick = () => {
    colors = {};
    textColor = null;
    generate();
  };
  const form = el('brief'),
    proof = root.querySelector('.proof');
  function fill(brief) {
    for (const field of fields) el(field).value = brief.fields[field] || '';
    el('width').value = brief.width || 1080;
    el('height').value = brief.height || 1440;
    additional = brief.fields.extras || [];
    projectName = brief.name || '';
  }
  function message(value, error = false) {
    el('status').textContent = value;
    el('status').dataset.error = String(error);
  }
  function actions(enabled) {
    for (const id of ['open', 'project', 'png','formats','proof-run','design-compose']) el(id).disabled = !enabled;
  }
  function readBrief() {
    const f = Object.fromEntries(fields.map((field) => [field, el(field).value]));
    f.extras = additional;
    return {
      fields: f,
      name: projectName || f.title || f.zh,
      width: Number(el('width').value),
      height: Number(el('height').value),
    };
  }
  function styleDraw() {
    return chosenDraw ?? (sourceLayout?.styleId === style ? sourceLayout.styleDraw || 0 : 0);
  }
  function settings(fixed) {
    const asset=el('asset').value;
    if (asset==='upload' && !upload) throw Error('请先选择一张图片。');
    return {
      style,brief:readBrief(),logo,colors,textColor,sourceGroups,fixed,typeStyle:typeStyle.value,
      composition:composition.value,draw:styleDraw(),plateDraw:plateDraw??styleDraw(),placements,
      effect:el('image-effect').value,focus:el('effect-focus').value,
      avoidPeople:avoid.checked,generatedPlate:generated && asset==='upload',
      asset:asset==='upload'?upload:asset==='sample'?'sample':null,
    };
  }
  function display(result) {
    const card=cards[style], brief=readBrief();
    current = result;
    el('design-compose').textContent=result.quality.warning?'优化排版 · 检查字色反差':'优化排版 · 对比原稿';
    const {peopleFit:fit,subjectFit}=result.project.page.design.stats;
    const scene=subjectFit==='saliency' ? '已按主体取景' : subjectFit==='whole' ? '未检测到主体，保留全图' : '未检测到人物';
    note.textContent = avoid.checked ? ({
      none:scene, body:'已避开人物',
      unavailable:subjectFit==='whole' ? '识别不可用，保留全图' : '识别不可用，可在画布画避让区'
    })[fit] : '已关闭';
    note.dataset.warn = String(fit==='unavailable');
    current.preview.setAttribute('aria-label', result.name + '，' + card.name);
    hooks.preview(current.preview, el('stage'));
    actions(true);
    message(brief.width + ' × ' + brief.height);
    const q=result.quality;
    const methods=result.project.page.design.stats.layoutMethods;
    const notes=posterNotes(result.project.page.design.stats);
    el('poster-notes').hidden=!notes.length;
    el('poster-decisions').textContent=notes.join('\n');
    el('quality').hidden=false;
    el('score-details').textContent=result.score ? '选稿评分 '+result.score+' / 100（含方案差异）' : '基础评分 '+q.base+' / 90（未计方案差异）';
    el('quality').textContent=q.error?'排版提醒 · '+q.error:
      [methods?.join('、') || '可直接编辑',q.warning || q.advice].filter(Boolean).join(' · ');
  }
  const review = el('design-review');
  function optimize(result,preset,valid=()=>result===current) {
    stopCopy();
    hooks.optimize({result,preset,valid,root});
  }
  el('design-compose').onclick = () => { if (current) optimize(current); };
  let desk;
  el('design-open').onclick = async () => {
    try {
      const { mountReview } = await import('./design-desk.js');
      if (!root.host.closest('dialog').open) return;
      desk ??= mountReview(root, download, optimize);
      await desk.open(current, readBrief(), {...cards[style], ...colors});
    } catch (e) {
      message(e.message, true);
    }
  };
  const board=proofBoard(root,{download,optimize,apply:hooks.apply,select(result) {
    const {signature,stats}=result.project.page.design;
    composition.value=signature.styleComposition;
    chosenDraw=signature.styleDraw;
    plateDraw=stats.plateDraw;
    placements=stats.placements;
    display(result);
  }});
  el('proof-run').onclick=async()=>{
    stopCopy();
    const version=generation;
    const fixed=await protectedLayers;
    if (version===generation && current) board.open(settings(fixed),current);
  };
  const resetLibrary=mountLibrary(root,{
    read:()=>({style,...(el('kit-sign').checked?{brand:el('brand').value,logo}:{}),typeStyle:typeStyle.value,composition:composition.value,colors:palette({...cards[style],...colors}),
      effect:el('image-effect').value,focus:el('effect-focus').value,draw:styleDraw(),
      plateDraw:plateDraw??styleDraw(),placements:placements||{}}),
    apply(preset) {
      stopCopy();
      if (preset.style) {
        style=preset.style;
        typeStyle.value=preset.typeStyle||'';
        composition.value=preset.composition;
        chosenDraw=preset.draw;
        plateDraw=preset.plateDraw;
        placements=preset.placements;
      }
      if (preset.effect) {
        el('image-effect').value=preset.effect;
        el('focus-row').hidden=preset.effect!=='diffusion';
        el('effect-focus').value=preset.focus;
      }
      if(typeof preset.brand==='string'){
        el('brand').value=preset.brand;
        logo=preset.logo?.startsWith('data:image/png;base64,')?preset.logo:null;
        el('kit-sign').checked=true;
      }
      colors=palette(preset.colors);
      textColor=null;
      generate();
    },
  });
  async function generate() {
    clearTimeout(refreshTimer);
    quick.value=el('title').value;
    el('people-control').hidden = !upload || el('asset').value!=='upload';
    note.textContent = avoid.checked ? '正在识别主体…' : '已关闭';
    note.dataset.warn = 'false';
    const version = ++generation, card = cards[style];
    current = null;
    board.reset();
    el('quality').hidden=true;
    el('poster-notes').hidden=true;
    for (const key of colorKeys) el('style-' + key).value = colors[key] || card[key];
    el('style-accent').closest('label').hidden = style === 'editorial';
    actions(false);
    proof.setAttribute('aria-busy', 'true');
    message('正在排版');
    el('style-name').textContent = card.name;
    el('direction').textContent = card.rule || '';
    for (const button of el('styles').children)
      button.setAttribute('aria-pressed', String(button.dataset.id === style));
    try {
      const fixed=await protectedLayers;
      if(version!==generation) return;
      const result=await renderStyle(settings(fixed));
      if (version!==generation) return;
      display(result);
    } catch (e) {
      if (version === generation) {
        note.textContent = e.message.includes('人物') ? e.message : '';
        note.dataset.warn = 'true';
        message(e.message, true);
        hooks.clear();
        el('stage').replaceChildren();
      }
    } finally {
      if (version === generation) proof.setAttribute('aria-busy', 'false');
    }
  }
  for (const [id, card] of Object.entries(cards)) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'choice';
    button.dataset.id = id;
    const thumb = new Image();
    thumb.src = '/styles/previews/' + id + '.jpg';
    thumb.alt = '';
    const caption = document.createElement('span');
    caption.textContent = card.name;
    button.append(thumb, caption);
    button.addEventListener('click', () => {
      style = id;
      track('style',{style:id});
      resetDraw();
      generate();
    });
    el('styles').append(button);
  }
  el('styles').addEventListener('keydown', (e) => {
    if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(e.key)) return;
    const buttons = Array.from(el('styles').children),
      index = buttons.indexOf(e.target);
    if (index < 0) return;
    e.preventDefault();
    const next =
      e.key === 'Home'
        ? 0
        : e.key === 'End'
          ? buttons.length - 1
          : (index + (e.key === 'ArrowRight' ? 1 : -1) + buttons.length) % buttons.length;
    buttons[next].focus();
    buttons[next].click();
  });
  form.addEventListener('input', () => {
    generation++;
    current = null;
    actions(false);
    proof.setAttribute('aria-busy', 'false');
    el('quality').hidden=true;
    el('poster-notes').hidden=true;
    message('内容已修改');
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(()=>{ if(form.checkValidity() && !submit.disabled) generate(); },350);
  });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (submit.disabled) return;
    stopCopy();
    generate();
  });
  el('image-effect').onchange = () => {
    el('focus-row').hidden = el('image-effect').value !== 'diffusion';
    generate();
  };
  el('effect-focus').onchange = generate;
  const write = el('write-from-upload');
  let original, generated = false;
  el('restyle-photo').onclick = () => restyle(style);
  async function restyle(initialStyle) {
    const source = upload;
    const choice = await chooseStyleImage({
      source, style:initialStyle, colors,
      layout:{...readBrief(), layoutStyle:style, draw:styleDraw(), composition:composition.value,
        layoutMethods:current?.project.page.design.stats.layoutMethods},
    });
    if (!choice || source!==upload) return;
    stopCopy();
    original ||= {upload,style,generated,chosenDraw,plateDraw,placements};
    upload = choice.image;
    if(choice.style && style!==choice.style) resetDraw();
    style = choice.style || style;
    generated = true;
    syncWrite();
    await generate();
    return true;
  }
  el('restore-photo').onclick = () => {
    stopCopy();
    ({upload,style,generated,chosenDraw,plateDraw,placements} = original);
    original = null;
    syncWrite();
    generate();
  };
  function syncWrite() {
    el('style-photo-actions').hidden = !upload || el('asset').value !== 'upload';
    el('restore-photo').hidden = !original;
    write.hidden = !upload || el('asset').value !== 'upload' || !document.getElementById('caption-form');
  }
  let autoJob, editedCopy = false;
  const submit = form.querySelector('[type=submit]');
  let fileVersion = 0;
  function cancelRead() {
    fileVersion++;
    submit.disabled = false;
  }
  const stopCopy = () => {
    autoJob?.abort();
    autoJob = null;
    write.textContent = '看图写文案';
  };
  async function writeAutomatically(source) {
    if (!document.getElementById('caption-form')) return;
    const request = autoJob = new AbortController();
    const original = readBrief().fields;
    write.textContent = '正在写文案 · 自己选';
    try {
      const {values,language} = await autoCopy(source,request.signal);
      if (source!==upload || request.signal.aborted || el('asset').value!=='upload' ||
          fields.some(k=>el(k).value!==original[k])) return;
      for (const k of Object.keys(values)) el(k).value = values[k];
      await generate();
      if (request.signal.aborted) return;
      if (current) trackCopy('style',language,true);
      else {
        for (const k of Object.keys(values)) el(k).value = original[k];
        await generate();
      }
    } catch (err) {
      if (!request.signal.aborted) message(err.message,true);
    } finally {
      if (request===autoJob) stopCopy();
    }
  }
  function keepWords() {
    editedCopy = true;
    stopCopy();
  }
  for (const k of fields) el(k).addEventListener('input',keepWords);
  write.onclick = () => {
    stopCopy();
    const image = upload;
    const previous = readBrief().fields;
    openImageCopy({
      context:'视觉风格', source:image, action:'放入风格样稿',
      hint:'替换样稿的标题、副标题和说明。确认应用风格后才会更新主画布。',
      async start(file, values) {
        if (upload !== image) throw Error('图片已变化，请重新打开。');
        for (const key of Object.keys(values)) el(key).value = values[key];
        await generate();
        if (!current) {
          for (const key of Object.keys(values)) el(key).value = previous[key];
          await generate();
          throw Error('这组文字不适合当前风格，请缩短后重试。');
        }
        keepWords();
      },
    });
  };
  el('asset').onchange = () => {
    cancelRead();
    stopCopy();
    syncWrite();
    el('photo').hidden = el('asset').value !== 'upload';
    if (el('asset').value !== 'upload' || upload) generate();
    else { generation++; current=null; actions(false); message('请选择图片'); }
  };
  function asData(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    });
  }
  el('photo').onchange = async () => {
    const file = el('photo').files[0];
    if (!file) return;
    const version = ++fileVersion;
    submit.disabled = true;
    try {
      stopCopy();
      const nextImage = await asData(file);
      if (version !== fileVersion || el('asset').value !== 'upload') return;
      original = null;
      generated = false;
      upload = nextImage;
      syncWrite();
      generate();
      // A manually edited or imported brief wins, even if it preceded the photo.
      if (!editedCopy) writeAutomatically(upload);
    } catch {
      if (version === fileVersion) message('图片无法读取。', true);
    } finally {
      if (version === fileVersion) submit.disabled = false;
    }
  };
  function fromPage(page) {
    const copy = { ...page.copy },
      groups = page.design?.groups || [];
    const refs = groups
      .filter((g) => g.referenceText)
      .map((g) => ({
        role: g.referenceText.role,
        text:
          g.items
            .filter((i) => i.kind === 'text' && !i.hidden)
            .map((i) => i.value)
            .join('\n') || g.referenceText.text,
      }));
    if (refs.length) {
      let seenTitle = false;
      const content = { title: [], zh: [], brand: [], date: [], note: [] };
      for (const row of refs) {
        const key =
          row.role === 'title'
            ? 'title'
            : row.role === 'translation'
              ? 'zh'
              : row.role === 'date'
                ? 'date'
                : seenTitle
                  ? 'note'
                  : 'brand';
        if (key === 'title') seenTitle = true;
        content[key].push(row.text);
      }
      for (const key of fields) if (content[key].length) copy[key] = content[key].join('\n');
    }
    fill({
      fields: copy,
      width: page.width,
      height: page.height,
      name: sourceProject?.title || copy.zh || copy.title,
    });
  }
  function importedPage() {
    return sourceProject.series?.length
      ? sourceProject.series[Number(el('source-page').value)]
      : sourceProject.page;
  }
  el('import').onclick = () => el('project-input').click();
  el('project-input').onchange = async () => {
    const file = el('project-input').files[0];
    if (!file) return;
    try {
      const doc = JSON.parse(await file.text());
      if (doc.format !== 'pianke-studio' || !doc.page?.copy)
        throw Error('请选择工作台导出的 .pianke.json 工程。');
      sourceProject = doc;
      const pages = doc.series?.length ? doc.series : [doc.page],
        selector = el('source-page');
      selector.replaceChildren();
      pages.forEach((p, i) =>
        selector.add(new Option(i + 1 + ' · ' + (p.design?.label || '画板'), String(i))),
      );
      selector.value = String(Math.max(0, Math.min(pages.length - 1, doc.seriesIndex ?? 0)));
      el('source-pages').hidden = false;
      keepWords();
      fromPage(importedPage());
      await generate();
    } catch (e) {
      message(e.message, true);
    }
    el('project-input').value = '';
  };
  el('source-page').onchange = () => {
    keepWords();
    fromPage(importedPage());
    generate();
  };
  function download(blob, filename) {
    const url = URL.createObjectURL(blob),
      link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }
  el('png').onclick = () => {
    if (current) {
      const result = current;
      result.preview.toBlob((blob) => {
        if (blob) download(blob, result.project.title + '.png');
      }, 'image/png');
    }
  };
  el('project').onclick = () => {
    if (current)
      download(
        new Blob([JSON.stringify(current.project)], { type: 'application/json' }),
        current.project.title + '.pianke.json',
      );
  };
  async function openInEditor(project, button) {
    button.disabled = true;
    try {
      message('正在应用风格');
      await hooks.apply(project.page);
    } catch (e) {
      button.disabled = false;
      message(e.message || '应用失败，请重试。', true);
    }
  }
  el('open').onclick = () => {
    if (current) openInEditor(current.project, el('open'));
  };
  el('source-open').onclick = () => {
    const page = importedPage(),
      project = { ...sourceProject, page: { ...page }, series: [], seriesIndex: -1, favorites: [] };
    if (project.page.image) delete project.page.photoId;
    project.title = (
      sourceProject.series?.length
        ? sourceProject.title + ' · ' + (page.design?.label || '画板')
        : sourceProject.title
    ).slice(0, 40);
    openInEditor(project, el('source-open'));
  };
  return {
    restyle: () => restyle(sourceLayout?.styleId),
    async start(page, requestedStyle, entry={}) {
      cancelRead();
      stopCopy();
      editedCopy = false;
      root.querySelector('.downloads').open = false;
      original = null;
      avoid.checked = page?.design?.stats?.avoidPeople !== false;
      generated = !!page?.design?.stats?.generatedPlate;
      el('image-effect').value = page?.design?.stats?.imageEffect || 'none';
      el('effect-focus').value = page?.design?.stats?.effectFocus || 'auto';
      el('focus-row').hidden = el('image-effect').value !== 'diffusion';
      resetLibrary();
      el('kit-sign').checked=false;
      el('kit-logo').value='';
      const mark=page?.design?.groups.find(g=>g.brandMark&&g.locked&&!g.hidden);
      logo=mark?.items[0]?.src||null;
      protectedLayers=fixedLayers(logo ? {...page,design:{...page.design,groups:page.design.groups.filter(g=>g!==mark)}} : page);
      resetDraw();
      sourceLayout = page?.design?.signature;
      typeStyle.value=sourceLayout?.typeStyle||'';
      if (sourceLayout?.styleId && (!requestedStyle || requestedStyle===sourceLayout.styleId)) {
        plateDraw=page.design.stats?.plateDraw;
        placements=page.design.stats?.placements;
      }
      composition.value = compositionOptions.some(([id]) => id === sourceLayout?.styleComposition)
        ? sourceLayout.styleComposition : 'native';
      sourceGroups = sourceLayout?.styleId ? page.design.groups : null;
      colors = chosenColors(page);
      textColor =
        page?.design?.stats?.styleGlobalInk || (!sourceLayout?.styleId && colors.ink)
          ? page.color
          : null;
      root.querySelector('.palette-options').open = false;
      sourceProject = null;
      el('source-pages').hidden = true;
      el('source-open').disabled = false;
      if (page) {
        fromPage(page);
        const stats = page.design?.stats || {};
        const initial = Object.hasOwn(stats, 'styleSource')
          ? stats.styleSource
          : page.blank ? 'sample' : page.image || 'sample';
        upload = initial && initial !== 'sample' ? initial : null;
        el('asset').value = upload ? 'upload' : initial === 'sample' ? 'sample' : 'none';
        style = Object.keys(cards).find((id) => 'visual-' + id === stats.archetype) || style;
      } else {
        fill(defaultBrief);
        upload = null;
        el('asset').value = 'sample';
      }
      const example=examples.find(x=>x.id===entry.example);
      if (!page && example) {
        const version=++generation;
        actions(false);
        message('正在打开示例…');
        const response=await fetch('/scene-art/'+example.photo+'.jpg');
        if(!response.ok) throw Error('示例图片未载入');
        const data=await asData(await response.blob());
        if(version!==generation) return;
        fill({fields:example.fields});
        style=example.style;
        chosenDraw=example.draw;
        plateDraw=0;
        upload=data;
        editedCopy=true;
        el('asset').value='upload';
      } else if(!page && entry.example==='wave'){
        style='retro';
        fill({fields:{title:'INTO THE SWELL',zh:'乘风破浪',note:'越过浪尖，海天之间又多了一条航线。'}});
      } else if(!page && entry.words!==undefined){
        style='editorial';
        el('asset').value='none';
        fill({fields:{title:''}});
        root.querySelector('.options').open=true;
        quick.focus();
      }
      if (Object.hasOwn(cards, requestedStyle)) style = requestedStyle;
      el('photo').hidden = el('asset').value !== 'upload';
      el('photo').value = '';
      syncWrite();
      originalFormat=readBrief();
      el('purpose').value='';
      if(!page && entry.words!==undefined) {
        quick.value='';
        actions(false);
        hooks.clear();
        current=null;
        proof.setAttribute('aria-busy','false');
        el('style-name').textContent='文字起稿';
        el('status').textContent='输入标题后自动排版';
        el('stage').textContent='在右侧填写标题，预览会出现在这里';
        el('quality').hidden=el('poster-notes').hidden=true;
        return;
      }
      generate();
    },
    cancel() {
      clearTimeout(refreshTimer);
      if (review.open) review.close();
      board.reset();
      resetLibrary();
      protectedLayers=null;
      cancelRead();
      stopCopy();
      generation++;
      current = null;
    },
  };
}
