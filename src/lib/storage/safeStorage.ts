/**
 * NOIR — Safe LocalStorage access.
 *
 * A single choke point for all persistence. Accessing `localStorage` can
 * throw in the browser (private mode, disabled cookies, SecurityError on
 * some browsers, or `localStorage` being undefined in SSR/preview contexts),
 * so every read/write is wrapped. Callers get a boolean result and the app
 * degrades to in-memory state instead of crashing.
 */

const MEMORY_FALLBACK = new Map<string, string>();
let memoryOnly = false;

function isStorageAvailable(): boolean {
  if (memoryOnly) return false;
  try {
    if (typeof localStorage === 'undefined') {
      memoryOnly = true;
      return false;
    }
    // Probe with a real write; some browsers only throw on write.
    const probe = '__noir_probe__';
    localStorage.setItem(probe, '1');
    localStorage.removeItem(probe);
    return true;
  } catch {
    memoryOnly = true;
    return false;
  }
}

export function storageRead(key: string): string | null {
  try {
    if (!isStorageAvailable()) return memoryFallbackRead(key);
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function storageWrite(key: string, value: string): boolean {
  try {
    if (!isStorageAvailable()) {
      memoryFallbackWrite(key, value);
      return false;
    }
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

export function storageRemove(key: string): void {
  try {
    if (!isStorageAvailable()) {
      MEMORY_FALLBACK.delete(key);
      return;
    }
    localStorage.removeItem(key);
  } catch {
    /* no-op */
  }
}

function memoryFallbackRead(key: string): string | null {
  return MEMORY_FALLBACK.has(key) ? (MEMORY_FALLBACK.get(key) as string) : null;
}

function memoryFallbackWrite(key: string, value: string): void {
  MEMORY_FALLBACK.set(key, value);
}

/** True when persistence is unavailable and state lives only in memory. */
export function isPersistenceLimited(): boolean {
  return memoryOnly;
}
