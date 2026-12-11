// QZN .qzn format: CryptoKit AES.GCM combined = nonce(12) + ciphertext + tag(16).
// This module performs local cryptography only. It has no network operations.
export const MAX_BACKUP_BYTES = 64 * 1024 * 1024;
export function decodeBase64(value) {
  if (typeof value !== 'string' || value.length % 4 !== 0 || !/^[A-Za-z0-9+/]*={0,2}$/.test(value)) throw new Error('La copia contiene datos de cifrado inválidos.');
  const binary = atob(value);
  return Uint8Array.from(binary, c => c.charCodeAt(0));
}
export function parseEnvelope(text) {
  if (typeof text !== 'string' || text.length > MAX_BACKUP_BYTES) throw new Error('La copia supera el límite de 64 MB.');
  let value;
  try { value = JSON.parse(text); } catch { throw new Error('Selecciona una copia cifrada .qzn creada por QZN Passcheck.'); }
  if (!value || value.version !== 1 || !Number.isInteger(value.rounds) || value.rounds < 100000 || value.rounds > 2000000) throw new Error('Formato o versión de copia no compatible.');
  const salt = decodeBase64(value.salt), sealed = decodeBase64(value.sealed);
  if (salt.length !== 16 || sealed.length < 28) throw new Error('La copia está incompleta o dañada.');
  return {version:1, rounds:value.rounds, salt:value.salt, sealed:value.sealed};
}
export async function decryptVault(envelope, password, cryptoAPI = globalThis.crypto) {
  if (!cryptoAPI?.subtle) throw new Error('Abre la aplicación por HTTPS en Safari.');
  if (typeof password !== 'string' || !password.length) throw new Error('Introduce la contraseña maestra de esta copia.');
  // Keep the exact password first. Apple keyboards can encode the same accented
  // character as one code point or a letter + combining mark. Authenticate each
  // canonical representation with GCM; never trim, change case or punctuation.
  const candidates = [...new Set([password,password.normalize('NFC'),password.normalize('NFD')])];
  const salt=decodeBase64(envelope.salt), combined=decodeBase64(envelope.sealed);
  let clear;
  try {
    for (const candidate of candidates) {
      const passBytes=new TextEncoder().encode(candidate);
      let key;
      try {
        const material=await cryptoAPI.subtle.importKey('raw',passBytes,'PBKDF2',false,['deriveKey']);
        key=await cryptoAPI.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations:envelope.rounds},material,{name:'AES-GCM',length:256},false,['decrypt']);
      } catch { throw new Error('Este navegador no ha podido preparar el descifrado local. Actualiza Safari e inténtalo de nuevo.'); }
      finally { passBytes.fill(0); }
      try {
        clear=new Uint8Array(await cryptoAPI.subtle.decrypt({name:'AES-GCM',iv:combined.subarray(0,12),tagLength:128},key,combined.subarray(12)));
        break;
      } catch(error) {
        if(error?.name!=='OperationError') throw new Error('El navegador no ha podido ejecutar el descifrado local. Actualiza Safari e inténtalo de nuevo.');
      }
    }
  } finally { candidates.fill(''); }
  if(!clear) throw new Error('No se pudo abrir esta copia con la contraseña introducida. Comprueba los caracteres con «Ver» y utiliza una copia .qzn reciente. También puede ocurrir si el archivo está dañado.');
  let vault;
  try { vault = JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(clear)); }
  catch { throw new Error('No se puede leer el contenido de esta copia.'); }
  finally { clear.fill(0); }
  if (!vault || !Array.isArray(vault.entries) || vault.entries.length > 100000) throw new Error('La biblioteca no tiene una estructura compatible.');
  const entries = [];
  for (const item of vault.entries) {
    if (!item || typeof item !== 'object') throw new Error('Hay un registro inválido en la copia.');
    if (item.deletedAt != null) continue;
    for (const field of ['title','username','password','website','notes']) if (typeof item[field] !== 'string') throw new Error('Hay campos inválidos en la copia.');
    entries.push({id:String(item.id ?? entries.length), title:item.title, username:item.username, password:item.password, website:item.website, notes:item.notes, favorite:item.favorite === true, modified:typeof item.modified === 'number' ? item.modified : null});
  }
  return entries.sort((a,b) => a.title.localeCompare(b.title,'es',{sensitivity:'base'}));
}
export function safeWebsite(value) {
  try {
    const raw = value.trim();
    if (!raw) return null;
    const url = new URL(raw.includes('://') ? raw : `https://${raw}`);
    if (!['https:','http:'].includes(url.protocol) || !url.hostname || url.username || url.password) return null;
    return url;
  } catch { return null; }
}
