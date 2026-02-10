/**
 * Debug Logger Utility
 * Provides verbose logging that can be toggled on/off via storage
 */

const DEBUG_STORAGE_KEY = 'debug_mode_enabled';

// Cache for synchronous access
let _debugEnabledCache = false;

// Initialize cache
if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
  chrome.storage.local
    .get(DEBUG_STORAGE_KEY)
    .then((result) => {
      _debugEnabledCache = result[DEBUG_STORAGE_KEY] === true;
    })
    .catch(() => {
      /* ignore error */
    });

  // Listen for changes
  chrome.storage.onChanged.addListener((changes, namespace) => {
    if (namespace === 'local' && changes[DEBUG_STORAGE_KEY]) {
      _debugEnabledCache = changes[DEBUG_STORAGE_KEY].newValue === true;
      console.log(`logger: Debug mode cache updated to ${_debugEnabledCache}`);
    }
  });
}

/**
 * Check if debug mode is enabled
 */
export async function isDebugEnabled(): Promise<boolean> {
  try {
    const result = await chrome.storage.local.get(DEBUG_STORAGE_KEY);
    return result[DEBUG_STORAGE_KEY] === true;
  } catch (_error) {
    return false;
  }
}

/**
 * Enable or disable debug mode
 */
export async function setDebugMode(enabled: boolean): Promise<void> {
  try {
    await chrome.storage.local.set({ [DEBUG_STORAGE_KEY]: enabled });
    _debugEnabledCache = enabled; // Update cache immediately
    console.log(`🔧 Debug mode ${enabled ? 'enabled' : 'disabled'}`);
  } catch (error) {
    console.error('Failed to set debug mode:', error);
  }
}

/**
 * Debug log - only logs if debug mode is enabled
 */
export async function debugLog(category: string, message: string, data?: unknown): Promise<void> {
  const debugEnabled = await isDebugEnabled();
  if (debugEnabled) {
    const timestamp = new Date().toISOString();
    const prefix = `[${timestamp}] [${category}]`;

    if (data !== undefined) {
      console.log(`${prefix} ${message}`, data);
    } else {
      console.log(`${prefix} ${message}`);
    }
  }
}

/**
 * Synchronous debug log (checks cached debug state)
 */
export function debugLogSync(category: string, message: string, data?: unknown): void {
  if (!_debugEnabledCache) return;

  const timestamp = new Date().toISOString();
  const prefix = `[${timestamp}] [${category}]`;

  if (data !== undefined) {
    console.log(`${prefix} ${message}`, data);
  } else {
    console.log(`${prefix} ${message}`);
  }
}

/**
 * Error log - always logs regardless of debug mode
 */
export function errorLog(category: string, message: string, error?: unknown): void {
  const timestamp = new Date().toISOString();
  console.error(`[${timestamp}] [${category}] ❌ ${message}`, error);
}

/**
 * Success log - always logs regardless of debug mode
 */
export function successLog(category: string, message: string): void {
  const timestamp = new Date().toISOString();
  console.log(`[${timestamp}] [${category}] ✅ ${message}`);
}
