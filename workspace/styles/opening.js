// Keep the native scene buttons, form and resume handler in charge of starting a project.
const studies = [
  {scene:'blank', file:'fold', name:'自由起稿', about:'打开空白画布，自由排版', title:'折页研究', english:'Fold Study', alt:'朱红纸带弯折成环，立在群青色台面上'},
  {scene:'portfolio', file:'folio', name:'封面设计', about:'填写作品信息，生成作品集封面', title:'装帧研究', english:'Binding Study', alt:'钴蓝与朱红的精装书旁，一册打开的书呈扇形展开'},
  {scene:'reference', file:'register', name:'参考图转稿', about:'把参考图的文字和版式转为可编辑稿', title:'套印研究', english:'Registration Study', alt:'三块透明印版交叠，组成一只网点印刷的眼睛'},
];
export function mountOpening(dialog) {
  const picker = dialog.querySelector('#scene-pick');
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
    <figcaption><div class="opening-caption"><strong></strong><i lang="en"></i></div>
      <div class="opening-pagination"><button type="button" aria-label="上一幅作品"></button>
      <output aria-label="作品序号"></output><button type="button" aria-label="下一幅作品"></button></div>
    </figcaption>`;
  const arrows = figure.querySelectorAll('button');
  const chevron = '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M4 12h15m-6-6 6 6-6 6"/></svg>';
  arrows.forEach(button => {button.innerHTML = chevron;});
  const directory = document.createElement('div');
  directory.className = 'opening-directory';
  const title = document.createElement('h1');
  title.textContent = '新建作品';
  const styleButton = picker.nextElementSibling?.matches('[data-open-styles]') && picker.nextElementSibling;
  picker.before(figure, directory);
  directory.append(title, picker);
  if (styleButton) directory.append(styleButton);
  dialog.classList.add('opening-catalogue');

  function nameEntries() {
    if (!dialog.classList.contains('home')) return;
    for (const study of studies) {
      const copy = picker.querySelector('[data-scene="' + study.scene + '"] .scene-card-copy');
      if (!copy) continue;
      copy.querySelector('b').textContent = study.name;
      copy.querySelector('span').textContent = study.about;
    }
  }
  new MutationObserver(nameEntries).observe(picker, {childList:true});
  nameEntries();
  let active = -1;
  function display(i) {
    if (i === active || i < 0) return;
    active = i;
    const study = studies[i];
    const image = figure.querySelector('img');
    image.src = '/scene-art/opening-' + study.file + '.webp';
    image.alt = study.alt;
    figure.querySelector('strong').textContent = study.title;
    figure.querySelector('i').textContent = study.english;
    figure.querySelector('output').textContent = (i + 1) + ' / ' + studies.length;
    directory.dataset.study = study.scene;
  }
  function match(event) {
    const row = event.target.closest('[data-scene]');
    if (row) display(studies.findIndex(study => study.scene === row.dataset.scene));
  }
  picker.addEventListener('pointerover', event => {if (event.pointerType !== 'touch') match(event);});
  picker.addEventListener('focusin', match);
  arrows[0].onclick = () => display((active + studies.length - 1) % studies.length);
  arrows[1].onclick = () => display((active + 1) % studies.length);
  display(0);
}
