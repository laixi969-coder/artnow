// The original controls keep their listeners, ids and document state in the shared rail.
export function mountEditingDesk(bar) {
  const get = id => document.getElementById(id);
  // Only the workspace label changes. Account settings still use the login address.
  const account = get('account');
  if (/^studio-[a-f0-9]{10}@artnow\.invalid$/i.test(account?.textContent)) account.textContent = '本机用户';
  const pane = get('sheet-body');
  const inspector = pane.closest('.inspector');
  const shell = inspector.closest('.studio-shell');
  shell.classList.add('editing-desk');
  bar.prepend(document.querySelector('.nav-brand'));
  const groups = {
    layout: ['panel-layout','panel-motion'],
    layers: ['panel-layers'],
    appearance: ['panel-ground','panel-content','panel-works'],
  };
  const labels = {layout:'版式', layers:'图层', appearance:'素材与外观'};
  const tabs = document.createElement('div');
  tabs.className = 'desk-panel-tabs';
  tabs.setAttribute('role','tablist');
  tabs.setAttribute('aria-label','编辑面板');
  pane.prepend(tabs);
  for (const [key, ids] of Object.entries(groups)) {
    const tab = document.createElement('button');
    tab.type = 'button';
    tab.id = 'desk-tab-' + key;
    tab.textContent = labels[key];
    tab.dataset.tab = key;
    tab.setAttribute('role','tab');
    tab.setAttribute('aria-controls','desk-pane-' + key);
    tabs.append(tab);
    const panel = document.createElement('div');
    panel.id = 'desk-pane-' + key;
    panel.setAttribute('role','tabpanel');
    panel.setAttribute('aria-labelledby',tab.id);
    panel.append(...ids.map(get));
    pane.append(panel);
  }
  const buttons = [...tabs.children];
  function show(key) {
    for (const tab of buttons) {
      const selected = tab.dataset.tab === key;
      tab.tabIndex = selected ? 0 : -1;
      tab.setAttribute('aria-selected', String(selected));
      get(tab.getAttribute('aria-controls')).hidden = !selected;
    }
    pane.scrollTop = 0;
  }
  tabs.addEventListener('click',event => {
    const tab = event.target.closest('[role=tab]');
    if (tab) show(tab.dataset.tab);
  });
  tabs.addEventListener('keydown',event => {
    const i = buttons.indexOf(event.target);
    const index = {ArrowLeft:(i+2)%3, ArrowRight:(i+1)%3, Home:0, End:2}[event.key];
    if (index === undefined || i < 0) return;
    event.preventDefault();
    event.stopPropagation();
    show(buttons[index].dataset.tab);
    buttons[index].focus();
  });
  get('poster').addEventListener('click',event => {
    if (event.target.closest('[data-group]') && document.body.classList.contains('has-selection')) show('appearance');
  });
  show('layout');
  const rename = (selector, from, to) => {
    const el = document.querySelector(selector);
    if (!el) return;
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      if (walker.currentNode.textContent.trim() === from) {
        walker.currentNode.textContent = to;
        break;
      }
    }
  };
  rename('#panel-layout > summary','排版','版面设置');
  rename('#panel-layers > summary','图层','叠放顺序');
  rename('#panel-ground > summary','背景','画纸底色');
  rename('#panel-layout .copy-tools h2','文案','稿件文案');
  rename('#font-section .section-heading h2','字体','字体搭配');
  rename('#sheet-toggle .sheet-title','颜色与文字','编辑面板');
  rename('#shuffle','再次抽卡','换个排法');
  rename('#reference-pick','摘抄版式','参考转稿');
  rename('#export-pdf','导出 PDF','PDF 印刷');
  rename('#export-psd','导出 PSD','PSD 分层');
  rename('#export-svg','导出矢量','SVG 矢量');
  const words=document.createElement('button');
  words.textContent='文案';
  words.type='button';
  words.id='desk-words';
  words.onclick=()=>{show('layout');get('edit-photo-words').click()};
  tabs.prepend(words);
  const delivery = document.createElement('h2');
  delivery.className = 'desk-delivery-title';
  delivery.textContent = '作品交付';
  inspector.querySelector('.inspector-footer').prepend(delivery);
}
