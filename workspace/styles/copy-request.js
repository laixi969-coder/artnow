// One response covers all three languages. Remember only the last model result and a hash.
let cache;
export const languageForPhoto = () => sessionStorage.getItem('artnow-photo-language') || 'both';
export function copyFields(item,language) {
  return {title:language === 'zh' ? item.zh : item.en,
    zh:language === 'both' ? item.zh : '', note:language === 'en' ? item.lineEn : item.lineZh};
}

export function previewCanvas(photo,maxEdge=832) {
  const w = photo.naturalWidth, h = photo.naturalHeight;
  const canvas = document.createElement('canvas');
  const scale = Math.min(1,maxEdge/Math.max(w,h));
  canvas.width = Math.round(w*scale);
  canvas.height = Math.round(h*scale);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.drawImage(photo,0,0,canvas.width,canvas.height);
  return canvas;
}

async function imageHash(jpeg) {
  const digest = await crypto.subtle.digest('SHA-256',new TextEncoder().encode(jpeg));
  return Array.from(new Uint8Array(digest)).join('.');
}

// Reuse the last description only for the exact same reference. No extra vision call.
export async function recentSummary(photo) {
  if (!cache || Date.now()-cache.at >= 600000) return '';
  const hash = await imageHash(previewCanvas(photo).toDataURL('image/jpeg',.88));
  return cache.hash===hash ? cache.data.summary || '' : '';
}

// Keep provider diagnostics out of both the dialog and the automatic background toast.
async function requestCopy(path,init) {
  const fallback = '暂时无法生成文案，请重试或直接填写。';
  let response, data;
  try {
    response = await fetch('/v1/copy/'+path,init);
    data = await response.json();
  } catch {
    init.signal.throwIfAborted();
    throw Error(fallback);
  }
  if (response.ok && data) return data;
  if (response.status===401) throw Error('请重新登录后再试。');
  switch (data?.error) {
    case 'invalid_image': throw Error('图片无法读取，请换一张。');
    case 'vision_busy': throw Error('上一张图还在分析，请稍后重试。');
    case 'settings_changed': throw Error('请重新打开「看图写文案」再试。');
    default: throw Error(fallback);
  }
}

export async function captionRequest(jpeg,signal,reuse=true,alternate=false) {
  const policy = await requestCopy('policy',{signal});
  const hash = await imageHash(jpeg);
  const key = policy.revision + ':' + hash;
  signal.throwIfAborted();
  if (reuse && cache?.key === key && Date.now()-cache.at < 600000) {
    return structuredClone(cache.data);
  }
  const remote = policy.vision === 'api' || (policy.refine && policy.text === 'api');
  if (remote) {
    const info = (policy.vision === 'api' ? '缩小后的图片会发送至外部服务识别。' : '图片只在本机分析。') +
      (policy.refine && policy.text === 'api' ? '画面描述和初稿会发送至外部服务润色。' : '');
    if (!confirm(info + '继续生成文案？')) throw Error('已取消生成，可手写文案。');
  }
  const {summary,candidates} = await requestCopy('from-image',{method:'POST',signal,
    headers:{'Content-Type':'application/json'},body:JSON.stringify({image:jpeg, alternate, revision:policy.revision})});
  signal.throwIfAborted();
  if (!candidates?.length) throw Error('没有收到文案，请重试。');
  const data = {summary,candidates};
  cache = {key,hash,at:Date.now(),data:structuredClone(data)};
  return data;
}

export async function autoCopy(source,signal) {
  const url = new URL(source,location.href);
  if (url.origin !== location.origin && url.protocol !== 'data:') throw Error('仅支持本机图片。');
  const photo = new Image();
  photo.src = source;
  await photo.decode();
  signal.throwIfAborted();
  const jpeg = previewCanvas(photo).toDataURL('image/jpeg',.88);
  const data = await captionRequest(jpeg,signal);
  const language = languageForPhoto();
  return {values:copyFields(data.candidates[0],language),language};
}

export function trackCopy(entry,language,automatic=false) {
  fetch('/v1/events',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({name:'image_copy_apply',props:{language,entry,automatic}})}).catch(()=>{});
}
