// Only migrate the same origin, editor mode and account. Never overwrite a new
// database or remove the original. The version upgrade commits all rows together.
export function upgradeDocument(value, seen = new WeakSet()) {
  if (!value || typeof value !== 'object') return value;
  if (!Array.isArray(value) && Object.getPrototypeOf(value) !== Object.prototype) return value;
  if (seen.has(value)) return value;
  seen.add(value);
  if (typeof value.src === 'string' && /^[a-z]{5}-local:[a-f0-9]{64}$/.test(value.src))
    value.src = 'artnow' + value.src.slice(value.src.indexOf('-'));
  if (typeof value.format === 'string' && /^[a-z]{5}-(local-studio|export)$/.test(value.format))
    value.format = 'artnow' + value.format.slice(value.format.indexOf('-'));
  for (const child of Object.values(value)) upgradeDocument(child, seen);
  return value;
}

function copyPreferences() {
  try {
    const storage = globalThis.localStorage;
    if (!storage || storage.getItem('artnow.storage-upgraded')) return;
    for (const key of Object.keys(storage)) {
      const match = /^[a-z]{5}(\.panes|\.ratio|\.feedback\.closed|-studio-small-draft)$/.exec(key);
      if (!match || storage.getItem('artnow' + match[1]) !== null) continue;
      let value = storage.getItem(key);
      if (match[1] === '-studio-small-draft') {
        const draft = JSON.parse(value);
        if (draft?.format !== key.split('-')[0] + '-local-studio') continue;
        value = JSON.stringify(upgradeDocument(draft));
      }
      storage.setItem('artnow' + match[1], value);
    }
    storage.setItem('artnow.storage-upgraded', '1');
  } catch { /* Private browsing may disable local storage. */ }
}
copyPreferences();

function openDatabase(name, upgrade) {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(name, 1);
    request.onupgradeneeded = () => {
      if (!upgrade) return request.transaction.abort();
      try { upgrade(request.result); } catch { request.transaction.abort(); }
    };
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });
}

export async function migrateStorage(name, store) {
  if (!globalThis.indexedDB?.databases) return;
  // Some browsers allow opening a known database but deny listing names.
  // Discovery is optional and must not prevent the regular open() below.
  let names;
  try { names = await indexedDB.databases(); }
  catch { return; }
  if (names.some(db => db.name === name)) return;
  const suffix = name.slice('artnow'.length);
  const candidates = names.filter(db => db.version === 1 && /^[a-z]{5}-/.test(db.name)
    && db.name.slice(db.name.indexOf('-')) === suffix);
  if (candidates.length !== 1) return;
  const source = await openDatabase(candidates[0].name);
  try {
    if (!source.objectStoreNames.contains(store)) return;
    const from = source.transaction(store).objectStore(store);
    const keyPath = store === 'projects' ? 'id' : null;
    if (from.keyPath !== keyPath) return;
    const rows = await new Promise((resolve, reject) => {
      const keys = from.getAllKeys(), values = from.getAll();
      from.transaction.oncomplete = () => resolve([keys.result, values.result]);
      from.transaction.onabort = () => reject(from.transaction.error);
    });
    const target = await openDatabase(name, db => {
      const to = db.createObjectStore(store, { keyPath });
      rows[1].forEach((row, index) => {
        upgradeDocument(row);
        if (keyPath) to.add(row);
        else to.add(row, rows[0][index]);
      });
    });
    target.close();
  } finally { source.close(); }
}
