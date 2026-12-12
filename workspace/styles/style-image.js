import {cards} from './cards.js';
import {previewCanvas,recentSummary} from './copy-request.js';
import {stylePrompt} from './style-prompt.js';

const api = '/v1/images/style';
export async function chooseStyleImage({source, style, colors={}, summary='', layout={}}) {
  if (!source || document.getElementById('style-image-dialog')) return;
  const dialog = document.createElement('dialog');
  dialog.id = 'style-image-dialog';
  dialog.setAttribute('aria-labelledby','si-heading');
  dialog.innerHTML = `
    <div class="si-layout">
      <section class="si-proof">
        <div><img id="si-preview" alt="参考原图"></div>
        <div class="si-switch"><button id="si-before" aria-pressed="true">原图</button>
          <button id="si-after" aria-pressed="false" hidden>风格图</button>
          <a id="si-save" hidden>下载风格图 ↓</a></div>
      </section>
      <section class="si-controls">
        <header><h2 id="si-heading">生成风格图</h2><button id="si-close" aria-label="关闭">×</button></header>
        <p>保留原图和文案，选好后再替换底图。</p>
        <div class="si-style"><img id="si-sample" alt="排版风格示例">
          <label>视觉风格<select id="si-style" disabled></select></label></div>
        <div class="si-row"><label for="si-prompt">生图提示词</label><button id="si-reset" hidden>恢复自动提示词</button><button id="si-copy" disabled>复制提示词</button></div>
        <textarea id="si-prompt" rows="8" maxlength="2000" spellcheck="false"></textarea>
        <div class="si-service"><p id="si-policy" role="status">正在准备…</p>
          <button id="si-refresh" type="button" hidden>重新检查</button></div>
        <details id="si-recipient" hidden><summary>查看接收方</summary><p id="si-destination"></p></details>
        <div class="si-row"><button id="si-import">导入生成图</button>
          <input id="si-file" type="file" accept="image/png,image/jpeg,image/webp" hidden>
          <button id="si-generate" aria-describedby="si-policy" disabled>生成 1 张</button></div>
        <p id="si-status" role="status"></p>
        <footer><button id="si-cancel">保留当前底图</button>
          <button id="si-use" hidden>采用风格图 →</button></footer>
      </section>
    </div>`;
  const get = id=>dialog.querySelector('#si-'+id);
  const select=get('style'), prompt=get('prompt'), preview=get('preview'), status=get('status');
  const generate=get('generate'), before=get('before'), after=get('after'), use=get('use');
  select.add(new Option('沿用原图风格','original'));
  for (const [id,card] of Object.entries(cards)) select.add(new Option(card.name,id));
  select.value = Object.hasOwn(cards,style) ? style : 'original';
  const controller = new AbortController();
  const {signal} = controller;
  const object = source instanceof Blob;
  const url = object ? URL.createObjectURL(source) : source;
  let policy, reference, result, chosen, busy=false, template, promptOptions;
  const finish = new Promise(resolve=>{
    dialog.onclose = ()=>{
      controller.abort();
      if (object) URL.revokeObjectURL(url);
      dialog.remove();
      resolve(chosen);
    };
  });
  function close() {
    if (busy && !confirm('关闭后将停止等待结果，已发出的生图请求仍可能计费。确认关闭？')) return;
    dialog.close();
  }
  dialog.oncancel = e=>{e.preventDefault();close();};
  get('close').onclick=get('cancel').onclick=close;
  function show(generated) {
    preview.src=generated ? result.image : url;
    preview.alt=generated?'风格图':'参考原图';
    before.setAttribute('aria-pressed',!generated);
    after.setAttribute('aria-pressed',generated);
    use.hidden=!generated;
  }
  before.onclick=()=>show(false);
  after.onclick=()=>show(true);
  use.onclick=()=>{chosen=result;dialog.close();};
  const drafts = new Map();
  function update() {
    get('reset').hidden = template===prompt.value;
    get('reset').disabled = busy;
    generate.disabled=busy||!policy?.enabled||!reference||!prompt.value.trim();
    generate.classList.toggle('si-again',!!result);
    generate.textContent=busy?'处理中…':policy?.enabled===false?'生图未启用':result?'再生成 1 张':'生成 1 张';
    use.disabled=select.disabled=get('import').disabled=prompt.readOnly=busy;
  }
  function direction() {
    const sample=get('sample');
    sample.src=select.value==='original'?url:'/styles/previews/'+select.value+'.jpg';
    sample.alt=select.value==='original'?'参考图':'排版风格示例';
    template=stylePrompt(select.value,promptOptions);
    prompt.value=drafts.get(select.value) ?? template;
    update();
  }
  select.onchange=()=>{
    direction();
    if (result) show(false);
    status.textContent=result?'上次的风格图仍可查看。':'';
  };
  prompt.oninput=()=>{
    drafts.set(select.value,prompt.value);
    update();
  };
  get('reset').onclick=()=>{
    drafts.delete(select.value);
    direction();
    prompt.focus();
  };
  get('copy').onclick=async()=>{
    try { await navigator.clipboard.writeText(prompt.value); status.textContent='提示词已复制。'; }
    catch { prompt.select(); status.textContent='已选中提示词，请手动复制。'; }
  };
  async function display(image) {
    const photo=new Image();
    photo.src=image;
    await photo.decode();
    const w=photo.naturalWidth,h=photo.naturalHeight;
    if (Math.min(w,h)<64 || Math.max(w,h)>4096 || Math.max(w/h,h/w)>4)
      throw Error('图片每边应在 64 至 4096 像素之间，长宽比不超过 4:1。');
    const blob=await (await fetch(image)).blob();
    const name=(cards[select.value]?.name||'同风格新图')+'.'+blob.type.split('/')[1];
    result={style:select.value==='original'?style:select.value,image,file:new File([blob],name,{type:blob.type})};
    get('save').href=image;
    get('save').download=name;
    get('save').hidden=after.hidden=false;
    show(true);
    dialog.scrollTop=0;
    status.textContent='可切换原图对比，采用后仍能修改文字。';
  }
  generate.onclick=async()=>{
    if (generate.disabled) return;
    busy=true;
    update();
    status.textContent='正在生成，请保持窗口打开…';
    try {
      const res=await fetch(api,{method:'POST',signal,headers:{'Content-Type':'application/json'},
        body:JSON.stringify({image:reference,prompt:prompt.value,confirmed:true,revision:policy.revision})});
      const data=await res.json();
      if (!res.ok) {
        if (res.status===409 && data.error==='disabled') {
          policy=null;
          get('policy').textContent='暂时无法生成，请重新检查。';
          get('recipient').hidden=true;
          get('refresh').hidden=false;
          status.textContent='';
          return;
        }
        switch (data.error) {
          case 'busy': throw Error('上一张还在生成，请稍后再试。');
          case 'image': throw Error('请换一张参考图再试。');
          case 'prompt': throw Error('请填写 1 至 2000 字的提示词。');
          case 'unavailable': throw Error('连接中断，可能已计费，请核对后再试。');
          case 'invalid_response': throw Error('未返回可用的图片，可能已计费，请核对后再试。');
          default: throw Error(res.status===401?'请重新登录后再试。':'这次没能生成风格图，请稍后重试。');
        }
      }
      await display(data.image);
    } catch(e) {
      status.textContent=e instanceof TypeError || e instanceof SyntaxError || e instanceof DOMException ?
        '未能读取生成结果，可能已计费，请核对后再试。':e.message;
    } finally {busy=false;update();}
  };
  get('import').onclick=()=>get('file').click();
  get('file').onchange=async e=>{
    const file=e.target.files[0];
    e.target.value='';
    if (!file || busy) return;
    if (file.size>16*1024*1024 || !/^image\/(png|jpeg|webp)$/.test(file.type)) {
      status.textContent='请选择 16 MB 以内的 PNG、JPG 或 WebP。';
      return;
    }
    try {
      busy=true;
      update();
      const image=await new Promise((resolve,reject)=>{
        const reader=new FileReader();
        reader.onload=()=>resolve(reader.result);
        reader.onerror=reject;
        reader.readAsDataURL(file);
      });
      await display(image);
    } catch(e) {status.textContent=e instanceof DOMException?'无法读取图片。':e.message||'图片无法读取。';}
    finally {busy=false;update();}
  };
  document.body.append(dialog);
  dialog.showModal();
  try {
    if (!object && !url.startsWith('data:image/') && new URL(url,location.href).origin!==location.origin)
      throw Error('请使用本机图片。');
    show(false);
    await preview.decode();
    if (signal.aborted) return finish;
    summary ||= await recentSummary(preview);
    const {width,height} = layout;
    const hasCanvas = [width,height].every(n=>Number.isInteger(n) && n>=10 && n<=7200);
    promptOptions={
      ...layout, colors, summary,
      width:hasCanvas ? width : preview.naturalWidth,
      height:hasCanvas ? height : preview.naturalHeight,
    };
    reference=previewCanvas(preview,1536).toDataURL('image/jpeg',.9);
    direction();
    get('copy').disabled=false;
    await readPolicy();
  } catch {
    get('policy').textContent='参考图读取失败，请关闭后重试。';
  }
  async function readPolicy() {
    const refresh=get('refresh');
    refresh.disabled=true;
    try {
      const res=await fetch(api,{signal,cache:'no-store'});
      if (!res.ok) throw Error();
      policy=await res.json();
      const fee=policy.fee==null?'生成可能产生费用':'预计 ¥'+Number(policy.fee.toFixed(6))+' / 张';
      get('policy').textContent=policy.enabled?
        fee+'。点击生成会将缩小的参考图和提示词发送至外部服务。':
        '尚未启用生图。你可以复制提示词，或直接导入图片。';
      get('recipient').hidden=!policy.enabled || !policy.host;
      get('recipient').open=false;
      get('destination').textContent=policy.host || '';
      refresh.hidden=policy.enabled;
      status.textContent='';
    } catch {
      policy=null;
      get('policy').textContent='暂时无法生成，请稍后重试。';
      get('recipient').hidden=true;
      refresh.hidden=false;
    } finally { refresh.disabled=false; update(); }
  }
  get('refresh').onclick=readPolicy;
  return finish;
}
