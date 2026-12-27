// 簡單 KV：namespace:key。瀏覽器用 IndexedDB，測試用記憶體。
export function memoryStore() {
  const m = new Map();
  return {
    async get(ns, k) { const v = m.get(ns + ':' + k); return v === undefined ? undefined : structuredClone(v); },
    async put(ns, k, v) { m.set(ns + ':' + k, structuredClone(v)); },
    async del(ns, k) { m.delete(ns + ':' + k); },
    async all(ns) { return [...m].filter(([key]) => key.startsWith(ns + ':')).map(([, v]) => structuredClone(v)); },
  };
}

export function idbStore(name = 'ookm-food-lab-ag') {
  const open = new Promise((res, rej) => {
    const r = indexedDB.open(name, 1);
    r.onupgradeneeded = () => r.result.createObjectStore('kv');
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
  const run = async (mode, fn) => {
    const db = await open;
    return new Promise((res, rej) => {
      const tx = db.transaction('kv', mode);
      const req = fn(tx.objectStore('kv'));
      tx.oncomplete = () => res(req && req.result);
      tx.onerror = () => rej(tx.error);
    });
  };
  return {
    get: (ns, k) => run('readonly', (s) => s.get(ns + ':' + k)),
    put: (ns, k, v) => run('readwrite', (s) => s.put(v, ns + ':' + k)),
    del: (ns, k) => run('readwrite', (s) => s.delete(ns + ':' + k)),
    all: (ns) => run('readonly', (s) => s.getAll(IDBKeyRange.bound(ns + ':', ns + ':\uffff'))),
  };
}
