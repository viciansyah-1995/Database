import { normalizeWallpaper } from '../chat-wallpaper.js';

// A single atomic record per account: image and preference cannot get out of sync.
function wallpaperStore(userId, mode, value) {
  if (!userId) return Promise.reject(new Error('Masuk dulu untuk mengatur wallpaper.'));
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') { reject(new Error('Penyimpanan perangkat tidak tersedia.')); return; }
    let settled = false;
    let db;
    let transaction;
    const finish = (error, result) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      if (error && transaction) { try { transaction.abort(); } catch { /* Already settled. */ } }
      db?.close();
      if (error) reject(error); else resolve(result);
    };
    const timeout = setTimeout(() => finish(new Error('Penyimpanan wallpaper belum merespons. Coba lagi.')), 8000);
    let open;
    try { open = indexedDB.open('database-wallpaper-v1', 1); }
    catch { finish(new Error('Penyimpanan perangkat tidak tersedia.')); return; }
    open.onupgradeneeded = () => open.result.createObjectStore('preferences');
    open.onerror = () => finish(new Error('Wallpaper belum bisa dibuka. Periksa izin penyimpanan browser.'));
    open.onblocked = () => finish(new Error('Tutup tab aplikasi yang lama, lalu coba lagi.'));
    open.onsuccess = () => {
      db = open.result;
      if (settled) { db.close(); return; }
      try {
        transaction = db.transaction('preferences', mode);
        const store = transaction.objectStore('preferences');
        const request = mode === 'readwrite' ? store.put(value, userId) : store.get(userId);
        transaction.oncomplete = () => finish(null, mode === 'readwrite' ? value : request.result);
        transaction.onabort = transaction.onerror = () => finish(new Error('Wallpaper gagal disimpan. Penyimpanan mungkin penuh atau dibatasi.'));
      } catch { finish(new Error('Penyimpanan wallpaper sedang tidak tersedia. Coba lagi.')); }
    };
  });
}
export async function readChatWallpaper(userId) {
  return normalizeWallpaper(await wallpaperStore(userId, 'readonly'));
}
export async function saveChatWallpaper(userId, value) {
  const normalized = normalizeWallpaper(value);
  await wallpaperStore(userId, 'readwrite', normalized);
  return normalized;
}
