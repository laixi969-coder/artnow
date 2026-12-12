// The native font picker owns selection, keyboard navigation, favorites and undo.
// Only request a short sample when the user actually opens the menu.
function samples(studio, id) {
  const {copy,groups} = studio.state;
  const picked = id==='font-one' ? studio.layerTools().selection?.selection() || [] : [];
  const lines = picked.flatMap(index => groups[index]?.items || [])
    .filter(item=>!item.hidden && (item.kind==='text' || item.kind==='pathtext'))
    .map(item=>item.value).join('');
  const candidates = [lines,copy?.title,copy?.zh,copy?.note].filter(line=>typeof line==='string' && line);
  function first(pattern,limit,fallback) {
    for (const line of candidates) {
      const value = line.match(pattern)?.join('').trim();
      if (value) return Array.from(value).slice(0,limit).join('');
    }
    return fallback;
  }
  return {zh:first(/\p{Script=Han}/gu,7,'文字排版'),
    en:first(/[a-z0-9]+(?:[ .'-][a-z0-9]+)*/ig,14,'ArtNow 26')};
}

export function mountFontSamples(studio) {
  document.addEventListener('artnow:font-menu', async ({target,detail})=>{
    const {id,families,ensure,covers} = detail;
    const sample = samples(studio,id);
    const weight = Number(document.getElementById(id+'-w')?.value);
    const requests = [];
    const previews = [];
    for (const row of target.querySelectorAll('[data-font]')) {
      const key = row.dataset.font;
      const face = families[key];
      const button = row.querySelector('.font-picker-choose');
      if (!face?.core || !face.files || !button || button.disabled) continue;
      const value = face.zh ? sample.zh : sample.en;
      if (face.zh && !covers(key,value)) continue;
      const closest = weight ? Object.keys(face.files).map(Number)
        .reduce((a,b)=>Math.abs(b-weight)<Math.abs(a-weight)?b:a,face.core[0]) : face.core[1];
      const family = '"'+key+'@'+closest+'"';
      const span = document.createElement('span');
      span.className = 'font-sample';
      span.setAttribute('aria-hidden','true');
      span.style.fontFamily = family;
      button.append(span);
      requests.push({family,weight:400,value});
      previews.push({span,value,family});
    }
    if (!requests.length) return;
    try {
      await ensure(requests);
      for (const {span,value,family} of previews) {
        if (span.isConnected && document.fonts.check('20px '+family,value)) span.textContent = value;
      }
    } catch {
      // A preview is optional. Keep the original names and normal selection available.
      for (const {span} of previews) span.remove();
    }
  });
}
