import {cards} from './cards.js';
import {previewCanvas,recentSummary} from './copy-request.js';

// Artwork directions only. All copy is typeset separately by ArtNow.
const treatments = {
  surreal:'让主体悬在低光的反射面上，保留接触阴影。倒影中仅有一处轻微错位，远景退入薄雾。',
  brutal:'沿主体轮廓做硬边剪裁，与大块亮色和粗黑边直接相撞。保留少量原图纹理，阴影硬而短。',
  handmade:'把主体画在暖白纸面上，保留铅笔打稿的轻重和断线。用一笔不对称的彩色涂抹托住重心。',
  editorial:'用独立杂志的静物摄影语言，柔和单侧窗光、克制的色彩和干净的纸面。保持主体轮廓完整，让视线有停顿。',
  collage:'用撕纸剪影和一块放大的原图局部搭出两层空间。一条手绘色带在前后穿插，保留纸边阴影。',
  type:'将主体化作一个尺度鲜明的几何剪影。以错轴矩形和细线平衡重心，四周保留大面积色面。',
  tactile:'以厚纸纤维、浮雕压痕和细小散粒塑出主体。低角度侧光照出堆积厚度和微小投影。',
  retro:'如旧出版物的彩色图版，暗部有可见的印刷网点，边缘轻微套色偏移，侧面露出浅纸色边栏。',
  oriental:'以工笔图录的细线描出轮廓，薄施矿物色。让物象与宣纸留白形成疏密变化，远景淡墨收住。',
  industrial:'以工业图鉴的正投影视角呈现主体，轮廓锐利，材质清楚。辅以细刻线与局部剖面，避免标注。',
  digital:'模拟早期低分辨率显示器，暗底、有限色阶、微弱扫描线和像素抖动，保留完整清晰的剪影。',
  pop:'以高饱和丝网套色、粗轮廓、放射形色块强化主体，阴影使用稀疏波点，像街头招贴。',
  fashion:'拍成时装刊物主视觉，采用大胆近景裁切，柔和的高光与浓郁背景形成反差，突出材质细节。',
  lifestyle:'以自然晨光照亮主体，保留真实触感。用亚麻色、温和的树影和浅景深营造安静的生活场景。',
  cinema:'以电影剧照的构图重现画面，拉开前中后景，用方向明确的逆光、柔暗部和细微胶片颗粒叙事。',
  geometry:'提炼主体为圆、方、斜线构成的有限色块，保留独特轮廓，以不对称的面积比例形成平衡。',
  atlas:'把主体画成精细科学图谱，以沿形等高线和稀疏点阵解释结构，弱化背景，不虚构数值或注解。',
  optical:'围绕主体铺开疏密渐变的黑白曲线，以局部相位错移形成光学纵深，主体内留安静色面。',
  deco:'用对称阶梯、扇形放射线与细金属嵌边包围主体，以深色漆面衬托柔和的金属反光。',
  clay:'将主体重塑成手捏黏土微缩模型，边缘圆润，保留手工压痕。用小型布景、柔光和浅景深呈现。',
};

function instruction(id, colors, summary, ratio) {
  const card = {...(cards[id]||cards.editorial),...colors};
  const same = id==='original';
  const {x,y,w,h} = card.title;
  const area = [y+h/2<.37?'上':y+h/2>.63?'下':'中',x+w/2<.36?'左':x+w/2>.64?'右':''].join('');
  return [
    '以参考图为准，保留主体特征、数量与空间关系。'+(summary?'画面线索：'+summary.slice(0,140):''),
    same ? '沿用原图风格，匹配原图的媒介、色调、明暗关系、笔触和材质。通过轻微改变取景与环境细节，创作同系列的新画面。' :
      '风格：'+card.name+'。'+treatments[id],
    '画幅宽高比约 '+ratio+'。'+(same ? '在主体外侧留出干净、连续的空间，供后期排版。' :
      '以 '+card.paper+' 为底色参考，少量 '+card.accent+' 点缀。在画面'+area+'部留出平整、低细节的区域，便于后期叠加 '+card.ink+' 色标题。'),
    '只生成一张无字底图，不画标题、字母、数字、标志或水印。'
  ].join('\n');
}

const api = '/v1/images/style';
export async function chooseStyleImage({source, style, colors={}, summary=''}) {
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
  let policy, reference, result, chosen, busy=false, ratio, template;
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
    template=instruction(select.value,colors,summary,ratio);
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
    ratio=(preview.naturalWidth/preview.naturalHeight).toFixed(2)+':1';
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
