// Only the ORIGINAL ENCRYPTED envelope and a local import date are persisted.
const NAME = 'qzn-passcheck-mobile-v1';
function openDB() {
  return new Promise((resolve,reject) => {
    const request = indexedDB.open(NAME,1);
    request.onupgradeneeded = () => request.result.createObjectStore('vaults');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(new Error('No se pudo acceder al almacenamiento de este dispositivo.'));
  });
}
async function transaction(mode,operation) {
  const db = await openDB();
  return new Promise((resolve,reject) => {
    const tx = db.transaction('vaults',mode);
    const request = operation(tx.objectStore('vaults'));
    tx.oncomplete = () => { const result=request.result; db.close(); resolve(result); };
    tx.onerror = tx.onabort = () => { db.close(); reject(new Error('No se pudo guardar la copia en este dispositivo. No se ha subido a ningún servidor.')); };
  });
}
export const readLocalVault = () => transaction('readonly',store=>store.get('primary'));
export const saveLocalVault = (envelope) => transaction('readwrite',store=>store.put({envelope:JSON.stringify(envelope),importedAt:Date.now()},'primary'));
export const removeLocalVault = () => transaction('readwrite',store=>store.delete('primary'));
