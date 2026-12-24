/** localStorage that never throws: private browsing and full storage must not break a game. */
const memory = new Map()
export function read(key, fallback) {
  try { const v = localStorage.getItem(key); if (v != null) { const p = JSON.parse(v); return p ?? fallback } } catch { /* unreadable: treat as missing */ }
  return memory.has(key) ? JSON.parse(memory.get(key)) : fallback
}
export function write(key, value) {
  const s = JSON.stringify(value)
  try { localStorage.setItem(key, s); memory.delete(key) } catch { memory.set(key, s) }
}
export function remove(...keys) { for (const k of keys) { memory.delete(k); try { localStorage.removeItem(k) } catch { /* nothing to remove */ } } }
export const isObject = v => !!v && typeof v === 'object' && !Array.isArray(v)
