// Exercise the storage upgrade in an isolated browser origin with no user data.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');

(async () => {
  const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome' });
  try {
    const page = await browser.newPage();
    const source = ['../../studio/storage-upgrade.js','../site/styles/storage-upgrade.js']
      .map(name => path.resolve(__dirname,name)).find(file => fs.existsSync(file));
    await page.route('http://localhost/**', route => route.fulfill(
      route.request().url().endsWith('.js') ? {path:source,contentType:'text/javascript'} :
        {body:'<!doctype html>',contentType:'text/html'}));
    await page.goto('http://localhost/');
    const result = await page.evaluate(async () => {
      const read = (req) => new Promise((ok,fail) => {
        req.onsuccess = () => ok(req.result);
        req.onerror = () => fail(req.error);
      });
      const hash = 'a'.repeat(64);
      for (const account of ['one','two']) {
        const request = indexedDB.open('prior-editor-' + account,1);
        request.onupgradeneeded = () => {
          const store = request.result.createObjectStore('projects',{keyPath:'id'});
          store.add({id:'active', account, items:[{src:'prior-local:'+hash, text:'original'}]});
          store.add({id:'raster:'+hash, bytes:new Blob(['image'])});
        };
        (await read(request)).close();
      }
      const draft = indexedDB.open('prior-studio-drafts',1);
      draft.onupgradeneeded = () => draft.result.createObjectStore('drafts').add(
        { format:'prior-local-studio', elements:[{text:'草稿'}] }, 'active');
      (await read(draft)).close();
      localStorage.setItem('prior.ratio','4:5');
      localStorage.setItem('prior.panes','old');
      localStorage.setItem('artnow.panes','new');
      const {migrateStorage,upgradeDocument} = await import('/storage-upgrade.js');
      await migrateStorage('artnow-studio-drafts','drafts');
      const drafts = await read(indexedDB.open('artnow-studio-drafts'));
      const active = await read(drafts.transaction('drafts').objectStore('drafts').get('active'));
      await migrateStorage('artnow-editor-one','projects');
      const editor = await read(indexedDB.open('artnow-editor-one'));
      const get = id => read(editor.transaction('projects').objectStore('projects').get(id));
      const row = await get('active');
      const raster = await get('raster:'+hash);
      await read(editor.transaction('projects','readwrite').objectStore('projects').put({id:'active',account:'edited'}));
      await migrateStorage('artnow-editor-one','projects');
      const prior = await read(indexedDB.open('prior-editor-one'));
      const original = await read(prior.transaction('projects').objectStore('projects').get('active'));
      const cyclic = {src:'prior-local:'+hash};
      cyclic.self = cyclic;
      upgradeDocument(cyclic);
      Object.defineProperty(indexedDB,'databases',{configurable:true,
        value:async()=>{throw new DOMException('Unavailable','UnknownError');}});
      await migrateStorage('artnow-editor-one','projects');
      delete indexedDB.databases;
      return [cyclic.self.src==='artnow-local:'+hash,active.format,active.elements[0].text,localStorage['artnow.ratio'],localStorage['artnow.panes'],
        row.account,row.items[0].src === 'artnow-local:'+hash,await raster.bytes.text(),
        (await get('active')).account,original.items[0].src==='prior-local:'+hash,
        (await indexedDB.databases()).some(d => d.name==='artnow-editor-two'),
        upgradeDocument({format:'prior-export'}).format];
    });
    assert.deepEqual(result,[true,'artnow-local-studio','草稿','4:5','new','one',true,'image','edited',true,false,'artnow-export']);
    console.log('PASS 草稿、账号隔离、旧图片引用与二进制、保留原库与新编辑、导入格式');
  } finally { await browser.close(); }
})().catch(err=>{console.error(err);process.exitCode=1;});
