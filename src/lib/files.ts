/** Uploaded file bytes are kept in this browser's IndexedDB; nothing is uploaded to shared storage. */
const DB = "bm-files", STORE = "files";
function open(): Promise<IDBDatabase | null> {
  return new Promise((res) => {
    if (typeof indexedDB === "undefined") return res(null);
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => res(r.result);
    r.onerror = () => res(null);
  });
}
async function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T | undefined> {
  const db = await open();
  if (!db) return undefined;
  return new Promise((res) => {
    const t = db.transaction(STORE, mode);
    const q = fn(t.objectStore(STORE));
    t.oncomplete = () => { db.close(); res(q.result); };
    t.onerror = t.onabort = () => { db.close(); res(undefined); };
  });
}
export const putFile = async (id: string, blob: Blob) => (await run("readwrite", (s) => s.put(blob, id))) !== undefined;
export const getFile = (id: string) => run<Blob | undefined>("readonly", (s) => s.get(id));
export const deleteFile = (id: string) => run("readwrite", (s) => s.delete(id));
export const clearFiles = () => run("readwrite", (s) => s.clear());
