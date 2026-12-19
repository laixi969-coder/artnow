import { examples } from './examples.js';
import { mountDrafts } from './drafts.js';
// Keep the native scene buttons, form and resume handler in charge of starting a project.
const studies = [
  ['caption','照片起稿','用自己的标题，或让我帮你想一句'],
  ['blank','空白画布','自由排版'],
  ['reference','参考图转稿','提取文字和版式，逐层修改'],
  ['portfolio','作品集扉页','专题模板']
];
export function mountOpening(dialog) {
  const picker = dialog.querySelector('#scene-pick');
  mountDrafts(dialog);
  const logo = dialog.querySelector('.home-logo');
  const resume = dialog.querySelector('#scene-resume');
  const mast = document.createElement('header');
  mast.className = 'opening-mast';
  logo.before(mast);
  mast.append(logo, resume);

  const figure = document.createElement('figure');
  figure.className = 'opening-art';
  figure.innerHTML = `
    <div class="opening-print"><img width="724" height="724" alt=""></div>
    <div class="case-tools"><button type="button" aria-pressed="false">查看原图</button>
    <button type="button" data-example="swim">免费试这稿 ↗</button></div>
    <figcaption><div class="opening-caption"><strong></strong><i lang="en"></i></div>
      <div class="opening-pagination"><button type="button" aria-label="上一幅作品"></button>
      <output aria-label="作品序号"></output><button type="button" aria-label="下一幅作品"></button></div>
    </figcaption>`;
  const arrows = figure.querySelectorAll('.opening-pagination button');
  const chevron = '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M4 12h15m-6-6 6 6-6 6"/></svg>';
  arrows.forEach(button => {button.innerHTML = chevron;});
  const directory = document.createElement('div');
  directory.className = 'opening-directory';
  const title = document.createElement('h1');
  title.innerHTML = '一张照片，<br>试出多种排版。';
  const styleButton = picker.nextElementSibling?.matches('[data-open-styles]') && picker.nextElementSibling;
  picker.before(figure, directory);
  directory.append(title, picker);
  const extra = document.createElement('div');
  extra.className='opening-extra';
  directory.append(extra);
  if (styleButton) extra.append(styleButton);
  dialog.classList.add('opening-catalogue');

  function nameEntries() {
    if (!picker.firstElementChild) return;
    if (!picker.querySelector('[data-scene="caption"]')) {
      const item = document.createElement('button');
      item.className = 'scene-card';
      item.type = 'button';
      item.dataset.scene = 'caption';
      item.innerHTML = '<span class="scene-card-poster" aria-hidden="true"></span><span class="scene-card-copy"><b></b><span></span></span>';
      picker.firstElementChild.after(item);
    }
    for (const [scene,name,about] of studies) {
      const row = picker.querySelector('[data-scene="'+scene+'"]');
      if (!row) continue;
      row.querySelector('.scene-card-copy b').textContent = name;
      row.querySelector('.scene-card-copy span').textContent = about;
    }
    if (!picker.querySelector('[data-words]')) {
      const row=picker.querySelector('[data-scene=blank]').cloneNode(true);
      row.removeAttribute('data-scene');
      row.dataset.words='';
      row.querySelector('.scene-card-copy b').textContent='文字起稿';
      row.querySelector('.scene-card-copy span').textContent='输入标题或活动信息，直接试排';
      picker.append(row);
    }
  }
  new MutationObserver(nameEntries).observe(picker, {childList:true});
  nameEntries();
  const [original, use] = figure.querySelectorAll('.case-tools button');
  let active=0;
  function display(i, raw=false) {
    active=i;
    const sample=examples[i];
    const image=figure.querySelector('img');
    image.src='/scene-art/'+(raw ? sample.photo : sample.id+'-cover')+'.jpg';
    image.alt=sample.fields.title+' · '+(raw?'原图':sample.name);
    figure.querySelector('strong').textContent=sample.name;
    figure.querySelector('i').textContent=sample.fields.zh;
    figure.querySelector('output').textContent=(i+1)+' / '+examples.length;
    original.textContent=raw?'查看海报':'查看原图';
    original.setAttribute('aria-pressed', String(raw));
    use.dataset.example=sample.id;
  }
  original.onclick=()=>display(active,original.getAttribute('aria-pressed')!=='true');
  arrows[0].onclick=()=>display((active+examples.length-1)%examples.length);
  arrows[1].onclick=()=>display((active+1)%examples.length);
  display(0);

  // A shared link opens a fresh brief once, without overriding resume or subsequent back actions.
  const entry = { '#caption':'caption', '#portfolio':'portfolio' }[location.hash];
  if (entry) {
    const ready = new MutationObserver(openEntry);
    ready.observe(dialog,{attributes:true,attributeFilter:['open']});
    ready.observe(picker,{childList:true});
    function openEntry() {
      const item = picker.querySelector('[data-scene="' + entry + '"]');
      if (!dialog.open || !dialog.classList.contains('home') || !item) return;
      ready.disconnect();
      item.click();
    }
    openEntry();
  }
}
