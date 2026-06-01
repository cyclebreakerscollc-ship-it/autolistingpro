// Persists the user's default "watch folder" across sessions using IndexedDB.
// FileSystemDirectoryHandle objects are structured-cloneable, so they can be
// stored directly in IndexedDB and re-used later (after re-confirming
// permission). localStorage cannot store these handles.

const DB_NAME = "auto-listing-pro";
const STORE_NAME = "handles";
const KEY = "defaultWatchFolder";

interface StoredWatchFolder {
  handle: FileSystemDirectoryHandle;
  name: string;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveDefaultWatchFolder(
  handle: FileSystemDirectoryHandle,
  name: string,
): Promise<void> {
  const db = await openDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).put({ handle, name } as StoredWatchFolder, KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

export async function getDefaultWatchFolder(): Promise<StoredWatchFolder | null> {
  if (typeof indexedDB === "undefined") return null;
  const db = await openDb();
  try {
    return await new Promise<StoredWatchFolder | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).get(KEY);
      req.onsuccess = () => resolve((req.result as StoredWatchFolder) ?? null);
      req.onerror = () => reject(req.error);
    });
  } finally {
    db.close();
  }
}

export async function clearDefaultWatchFolder(): Promise<void> {
  const db = await openDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).delete(KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

// Re-confirms (or requests) read permission on a stored handle. Returns true if
// the handle is usable. Handles may have lost permission between sessions.
export async function ensureReadPermission(
  handle: FileSystemDirectoryHandle,
): Promise<boolean> {
  const anyHandle = handle as any;
  try {
    if ((await anyHandle.queryPermission?.({ mode: "read" })) === "granted") {
      return true;
    }
    if ((await anyHandle.requestPermission?.({ mode: "read" })) === "granted") {
      return true;
    }
  } catch {
    return false;
  }
  return false;
}
