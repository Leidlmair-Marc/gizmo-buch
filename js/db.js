// Speicher der App: alles liegt nur in IndexedDB auf diesem Gerät.
//
// WICHTIG für Updates:
// - DB_NAME nie ändern, sonst sind alle Einträge "weg".
// - Neue Speicher oder Felder: DB_VERSION um 1 erhöhen und unten eine neue Migration ergänzen.
//   Bestehende Migrationen nie ändern.

// Der Name ist absichtlich eindeutig: alle GitHub-Pages-Seiten eines Kontos teilen sich den Speicherort.
const DB_NAME = 'gizmo-erinnerungsbuch';
export const DB_VERSION = 1;
export const STORES = ['meta', 'milestones', 'entries', 'weights', 'health', 'photos'];

const MIGRATIONS = {
  1(db) {
    db.createObjectStore('meta', { keyPath: 'key' });
    for (const name of ['milestones', 'entries', 'weights', 'health', 'photos']) {
      db.createObjectStore(name, { keyPath: 'id' });
    }
  },
};

let dbPromise = null;

function open() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = (event) => {
      for (let v = event.oldVersion + 1; v <= DB_VERSION; v++) {
        MIGRATIONS[v](request.result, request.transaction);
      }
    };
    request.onsuccess = () => {
      const db = request.result;
      // Eine neuere App-Version will die Datenbank aktualisieren: Platz machen und neu laden.
      db.onversionchange = () => {
        db.close();
        location.reload();
      };
      resolve(db);
    };
    request.onerror = () => {
      dbPromise = null;
      reject(request.error);
    };
  });
  return dbPromise;
}

// Führt `work` in einer Transaktion aus: entweder wird alles gespeichert oder nichts.
function run(stores, mode, work) {
  return open().then((db) => new Promise((resolve, reject) => {
    const tx = db.transaction(stores, mode);
    let out;
    tx.oncomplete = () => resolve(out instanceof IDBRequest ? out.result : out);
    tx.onabort = () => reject(tx.error || new Error('Speichern abgebrochen'));
    try {
      out = work(tx);
    } catch (error) {
      tx.abort();
      reject(error);
    }
  }));
}

export const get = (store, key) => run(store, 'readonly', (tx) => tx.objectStore(store).get(key));
export const getAll = (store) => run(store, 'readonly', (tx) => tx.objectStore(store).getAll());
export const getAllKeys = (store) => run(store, 'readonly', (tx) => tx.objectStore(store).getAllKeys());
export const put = (store, value) => run(store, 'readwrite', (tx) => { tx.objectStore(store).put(value); });
export const remove = (store, key) => run(store, 'readwrite', (tx) => { tx.objectStore(store).delete(key); });

export async function getMeta(key, fallback) {
  const row = await get('meta', key);
  return row ? row.value : fallback;
}
export const setMeta = (key, value) => put('meta', { key, value });

// Datensatz und zugehörige Fotos gemeinsam speichern, damit nie ein halber Stand entsteht.
export function saveWithPhotos(store, record, { added = [], removed = [] } = {}) {
  return run([...new Set([store, 'photos'])], 'readwrite', (tx) => {
    const photos = tx.objectStore('photos');
    for (const photo of added) photos.put(photo);
    for (const id of removed) photos.delete(id);
    tx.objectStore(store).put(record);
  });
}

export function deleteWithPhotos(store, key, photoIds = []) {
  return run([store, 'photos'], 'readwrite', (tx) => {
    const photos = tx.objectStore('photos');
    for (const id of photoIds) photos.delete(id);
    tx.objectStore(store).delete(key);
  });
}

// Für das Wiederherstellen eines Backups.
export function replaceAll(rowsByStore) {
  return run(STORES, 'readwrite', (tx) => {
    for (const name of STORES) {
      const store = tx.objectStore(name);
      store.clear();
      for (const row of rowsByStore[name] || []) store.put(row);
    }
  });
}
