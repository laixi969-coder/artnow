// The host calls this module at document and export boundaries. Never send document content.
let active,scale=2,checkReceipt;
export function journey(){return active}
export function resumeJourney(value){
  active=value && /^[a-z\d-]{8,48}$/i.test(value.creation) &&
    ['photo','text','template','blank','reference','example'].includes(value.entry)
    ? {creation:value.creation,entry:value.entry} : null;
  if(checkReceipt)checkReceipt.hidden=true;
  resetDelivery();
}
export function track(stage,extra={}){
  if(!active || active.entry==='example')return;
  fetch('/v1/events',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({name:'artnow_flow',props:{...active,device:'desktop',stage,...extra}}),keepalive:true}).catch(()=>{});
}
function start(entry){
  resumeJourney({entry,creation:crypto.randomUUID()});
  track('entry');
}
export function pngScale(w,h){return Math.min(scale,4096/Math.max(w,h))}
export function delivered(format,state){
  if(!['downloaded','shared'].includes(state))return;
  track('generated',{format});
  track(state==='downloaded'?'download':'shared',{format});
  if(!checkReceipt)return;
  const current=active;
  checkReceipt.hidden=false;
  checkReceipt.textContent='已收到 '+format.toUpperCase()+' 文件？点击确认';
  checkReceipt.onclick=()=>{
    if(current===active)track('success',{format});
    checkReceipt.hidden=true;
  };
}
export function mountDelivery(editor){
  const $=id=>document.getElementById(id);
  const bar=document.createElement('div');
  bar.className='art-delivery';
  bar.innerHTML='<button id="versions" type="button">版本对比</button><select aria-label="PNG 导出尺寸" id="png-scale"><option value="1"></option><option value="2" selected></option></select><button id="receipt" type="button" hidden></button><button type="button" id="download-again" hidden>重新下载 · 不重复扣分</button><button type="button" id="export-ledger" hidden>积分记录</button>';
  document.querySelector('.inspector-footer').prepend(bar);
  checkReceipt=$('receipt');
  const menu=$('png-scale');
  let last;
  const refresh=()=>{
    const svg=document.querySelector('#poster svg[data-artwork]');
    if(!svg)return;
    const {width:w,height:h}=svg.viewBox.baseVal;
    if(!w||!h)return;
    if(active && last!==active){last=active;track('canvas')}
    const name=$('project-name');
    if(!name.value||/^未标题-\d+$|^未命名作品$/.test(name.value)){
      const copy=editor.current()?.copy;
      const title=(copy?.title||copy?.zh||'').replace(/\s+/g,' ').trim().slice(0,36);
      if(title){name.value=title;name.dispatchEvent(new Event('input',{bubbles:true}))}
    }
    for(const opt of menu.options){
      const k=Math.min(+opt.value,4096/Math.max(w,h));
      const label=(opt.value==='1'?'原尺寸':'高清')+' '+Math.round(w*k)+' × '+Math.round(h*k)+' · 免费';
      if(opt.textContent!==label)opt.textContent=label;
    }
  };
  new MutationObserver(refresh).observe($('poster'),{childList:true,subtree:true});
  menu.onchange=()=>{scale=Number(menu.value)};
  document.addEventListener('click',event=>{
    const button=event.target.closest('button');
    if(!button)return;
    const d=button.dataset;
    if(button.closest('#scene-dialog') && button.matches('[data-example],[data-words],[data-scene],[data-open-styles],#caption-demo')){
      start(d.example||button.id==='caption-demo'?'example':d.words!==undefined?'text':
        ({caption:'photo',reference:'reference',blank:'blank'})[d.scene]||'template');
    }
    if(button.id==='shuffle')track('draw');
    if(button.id==='work-save')track('save_request');
    if(button.matches('#save,#export-pdf,#export-psd,#export-svg'))track('export_request',{format:button.id==='save'?'png':button.id.slice(7)});
  },true);
  $('versions').onclick=()=>openVersions(editor);
  refresh();
}

// Store a full editable revision and a small preview together in one transaction.
async function library(){
  const response=await fetch('/v1/me',{cache:'no-store'});
  const {id}=await response.json();
  if(!response.ok||!id)throw Error('当前账号无法读取本机版本。');
  const db=await new Promise((resolve,reject)=>{
    const req=indexedDB.open('artnow-versions-'+id,1);
    req.onupgradeneeded=()=>req.result.createObjectStore('pages',{keyPath:'id'});
    req.onsuccess=()=>resolve(req.result);
    req.onerror=()=>reject(req.error);
  });
  return {close:()=>db.close(),run:(method,value)=>new Promise((resolve,reject)=>{
    const tx=db.transaction('pages',method==='getAll'?'readonly':'readwrite');
    const req=tx.objectStore('pages')[method](value);
    tx.oncomplete=()=>resolve(req.result);
    tx.onabort=()=>reject(Error('保存失败，请检查浏览器可用空间。'));
  })};
}
async function openVersions(editor){
  const dialog=document.createElement('dialog');
  dialog.className='version-room';
  dialog.innerHTML='<header><h2>版本对比</h2><button data-close>返回编辑</button></header><p role="status">正在读取本机收藏…</p><button data-save>收藏当前版本</button><section></section><div class="versions-list"></div>';
  document.body.append(dialog);
  const find=s=>dialog.querySelector(s),status=find('p'),save=find('[data-save]');
  let db,pair=[],rows=[],busy=false;
  dialog.onclose=()=>{db?.close();dialog.remove()};
  dialog.oncancel=e=>{if(busy)e.preventDefault()};
  find('[data-close]').onclick=()=>{if(!busy)dialog.close()};
  dialog.showModal();
  const action=async fn=>{
    if(busy)return;
    busy=true;
    dialog.setAttribute('aria-busy','true');
    try{await fn()}catch(err){status.textContent=err.message||'操作失败，原稿已保留。'}
    finally{dialog.removeAttribute('aria-busy');busy=false}
  };
  const collect=async()=>{
    const text=editor.studio.layerTools?.()?.text;
    if(text && !await text.flush())throw Error('请先结束文字编辑。');
    await editor.studio.flushCaption?.();
    const page=editor.current();
    if(!page)throw Error('请先创建作品。');
    const thumb=await editor.preview(page);
    const row={id:Date.now(),page,thumb,title:document.getElementById('project-name').value};
    await db.run('put',row);
    return row;
  };
  function render(){
    status.textContent='仅保存在当前账号和浏览器。点选两份对比，恢复前会自动收藏当前稿。';
    const list=find('.versions-list'),stage=find('section');
    list.replaceChildren();stage.replaceChildren();
    function button(label,fn){
      const b=document.createElement('button');b.textContent=label;b.onclick=()=>action(fn);return b;
    }
    for(const row of pair){
      const card=document.createElement('article'),img=new Image();
      img.src=row.thumb;
      img.alt=row.title;
      const restore=button('恢复此稿',async()=>{
        const identity=editor.identity();
        const saved=await collect();
        rows.unshift(saved);
        await editor.apply(structuredClone(row.page),()=>dialog.open&&editor.identity()===identity);
        dialog.close();
      });
      card.append(img,restore);
      stage.append(card);
    }
    for(const row of rows){
      const line=document.createElement('div');
      const use=button(row.title+' · '+new Date(row.id).toLocaleString(),()=>{
        pair=pair.includes(row)?pair.filter(r=>r!==row):[...pair,row].slice(-2);
        render();
      });
      const img=new Image();img.src=row.thumb;img.alt='';use.prepend(img);
      use.setAttribute('aria-pressed',String(pair.includes(row)));
      line.append(use,button('删除',async()=>{
        if(!confirm('仅删除本机收藏的这个版本？'))return;
        await db.run('delete',row.id);
        rows=rows.filter(r=>r!==row);pair=pair.filter(r=>r!==row);render();
      }));
      list.append(line);
    }
  }
  save.onclick=()=>action(async()=>{
    const row=await collect();
    rows.unshift(row);pair=[...pair,row].slice(-2);render();
  });
  await action(async()=>{
    db=await library();
    rows=(await db.run('getAll')).reverse();
    pair=rows.slice(0,2);
    render();
  });
}

let lastFile,receiptId;
function resetDelivery(){
  lastFile=receiptId=null;
  for(const id of ['receipt','download-again','export-ledger']){
    const el=document.getElementById(id);
    if(el)el.hidden=true;
  }
}
export async function permit(format,response){
  resetDelivery();
  try{
    const result=await response;
    receiptId=result?.receipt;
    return result;
  }catch(err){
    track('failed',{format});
    throw err;
  }
}
export function initiate(blob,name,download){
  try{download(blob,name)}
  catch(error){
    track('failed',{format:name.split('.').pop()});
    throw error;
  }
}
export function retain(blob,name,download){
  const again=document.getElementById('download-again'),ledger=document.getElementById('export-ledger');
  if(!again||!download)return;
  lastFile={blob,name,download};
  again.hidden=false;
  again.textContent='重新下载 · 不重复扣分';
  again.onclick=()=>{
    if(!lastFile)return;
    try{
      initiate(lastFile.blob,lastFile.name,lastFile.download);
      delivered(lastFile.name.split('.').pop(),'downloaded');
      again.textContent='已重新发起下载';
    }catch{again.textContent='未能下载 · 点此重试'}
  };
  ledger.hidden=!receiptId;
  ledger.textContent='核对本次积分';
  ledger.onclick=async()=>{
    const id=receiptId;
    try{
      const response=await fetch('/v1/credits/me',{cache:'no-store'});
      const row=(await response.json()).history.find(row=>row.receipt===id);
      if(id!==receiptId)return;
      ledger.textContent=row?'本次'+(row.refunded?'已退回 ':'已扣 ')+Math.abs(row.delta)+' 积分':'查看积分明细';
      if(!row)document.getElementById('credits-open').click();
    }catch{ledger.textContent='暂时无法核对 · 重试'}
  };
}
