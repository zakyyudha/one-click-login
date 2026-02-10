import type {
  AsyncResult,
  Environment,
  EnvironmentConfig,
  LastUsed,
  StorageKey,
  StoredConfig,
  UserProfile,
} from '@/types';
import { StorageKeys } from '@/types';

/**
 * Chrome Storage Service
 * Wrapper around chrome.storage.sync for credential and config management
 */

/**
 * Save environment-specific configuration
 * @param env - Target environment (staging or production)
 * @param config - Configuration to save
 */
export async function saveEnvironmentConfig(
  env: Environment,
  config: EnvironmentConfig
): Promise<void> {
  try {
    const key: StorageKey =
      env === 'staging' ? StorageKeys.STAGING_CONFIG : StorageKeys.PRODUCTION_CONFIG;

    await chrome.storage.sync.set({ [key]: config });
  } catch (error) {
    console.error(`Failed to save ${env} config:`, error);
    throw new Error(`Failed to save ${env} configuration`);
  }
}

/**
 * Get environment-specific configuration
 * @param env - Target environment
 * @returns Configuration or null if not found
 */
export async function getEnvironmentConfig(env: Environment): Promise<EnvironmentConfig | null> {
  try {
    const key: StorageKey =
      env === 'staging' ? StorageKeys.STAGING_CONFIG : StorageKeys.PRODUCTION_CONFIG;

    const result = await chrome.storage.sync.get(key);
    return (result[key] as EnvironmentConfig) || null;
  } catch (error) {
    console.error(`Failed to get ${env} config:`, error);
    return null;
  }
}

/**
 * Save last used settings for session persistence
 * @param environment - Last selected environment
 * @param username - Last entered username
 */
export async function saveLastUsed(environment: Environment, username: string): Promise<void> {
  try {
    const lastUsed: LastUsed = { environment, username };
    await chrome.storage.sync.set({ [StorageKeys.LAST_USED]: lastUsed });
  } catch (error) {
    console.error('Failed to save last used settings:', error);
    throw new Error('Failed to save session settings');
  }
}

/**
 * Get last used settings
 * @returns Last used settings or null
 */
export async function getLastUsed(): Promise<LastUsed | null> {
  try {
    const result = await chrome.storage.sync.get(StorageKeys.LAST_USED);
    return (result[StorageKeys.LAST_USED] as LastUsed) || null;
  } catch (error) {
    console.error('Failed to get last used settings:', error);
    return null;
  }
}

/**
 * Save temporary username for change detection
 * @param username - Current username
 */
export async function saveTempUsername(username: string): Promise<void> {
  try {
    await chrome.storage.sync.set({ [StorageKeys.TEMP_USERNAME]: username });
  } catch (error) {
    console.error('Failed to save temp username:', error);
    throw new Error('Failed to save username tracking');
  }
}

/**
 * Get temporary username for change detection
 * @returns Temporary username or null
 */
export async function getTempUsername(): Promise<string | null> {
  try {
    const result = await chrome.storage.sync.get(StorageKeys.TEMP_USERNAME);
    return (result[StorageKeys.TEMP_USERNAME] as string) || null;
  } catch (error) {
    console.error('Failed to get temp username:', error);
    return null;
  }
}

/**
 * Get complete configuration for all environments
 * @returns Complete stored configuration
 */
export async function getAllConfig(): Promise<StoredConfig> {
  try {
    const result = await chrome.storage.sync.get([
      StorageKeys.STAGING_CONFIG,
      StorageKeys.PRODUCTION_CONFIG,
      StorageKeys.LAST_USED,
      StorageKeys.TEMP_USERNAME,
      StorageKeys.ACTIVE_PROFILES,
    ]);

    return {
      staging: (result[StorageKeys.STAGING_CONFIG] as EnvironmentConfig) || null,
      production: (result[StorageKeys.PRODUCTION_CONFIG] as EnvironmentConfig) || null,
      lastUsed: (result[StorageKeys.LAST_USED] as LastUsed) || null,
      tempUsername: (result[StorageKeys.TEMP_USERNAME] as string) || null,
      activeProfiles: (result[StorageKeys.ACTIVE_PROFILES] as Record<
        Environment,
        UserProfile | null
      >) || {
        staging: null,
        production: null,
      },
    };
  } catch (error) {
    console.error('Failed to get all config:', error);
    return {
      staging: null,
      production: null,
      lastUsed: null,
      tempUsername: null,
      activeProfiles: { staging: null, production: null },
    };
  }
}

/**
 * Clear all stored data (use with caution)
 */
export async function clearAll(): Promise<void> {
  try {
    await chrome.storage.sync.clear();
  } catch (error) {
    console.error('Failed to clear storage:', error);
    throw new Error('Failed to clear all data');
  }
}

/**
 * Save active user profile for an environment
 */
export async function saveActiveProfile(
  env: Environment,
  profile: UserProfile | null
): Promise<void> {
  try {
    // Get existing profiles first
    const result = await chrome.storage.sync.get(StorageKeys.ACTIVE_PROFILES);
    const profiles = (result[StorageKeys.ACTIVE_PROFILES] as Record<
      Environment,
      UserProfile | null
    >) || {
      staging: null,
      production: null,
    };

    // Update specific environment
    profiles[env] = profile;

    await chrome.storage.sync.set({ [StorageKeys.ACTIVE_PROFILES]: profiles });
  } catch (error) {
    console.error(`Failed to save active profile for ${env}:`, error);
  }
}

/**
 * Get active user profile for an environment
 */
export async function getActiveProfile(env: Environment): Promise<UserProfile | null> {
  try {
    const result = await chrome.storage.sync.get(StorageKeys.ACTIVE_PROFILES);
    const profiles = (result[StorageKeys.ACTIVE_PROFILES] as Record<
      Environment,
      UserProfile | null
    >) || {
      staging: null,
      production: null,
    };

    return profiles[env] || null;
  } catch (error) {
    console.error(`Failed to get active profile for ${env}:`, error);
    return null;
  }
}

/**
 * Check if environment is configured
 * @param env - Environment to check
 * @returns True if configured, false otherwise
 */
export async function isEnvironmentConfigured(env: Environment): Promise<boolean> {
  const config = await getEnvironmentConfig(env);
  return config !== null && config.clientId !== '' && config.clientSecret !== '';
}

/**
 * Validate environment configuration
 * @param config - Configuration to validate
 * @returns Result with validation errors or success
 */
export function validateEnvironmentConfig(config: EnvironmentConfig): AsyncResult<boolean, string> {
  const errors: string[] = [];

  // Validate required fields
  if (!config.domain || config.domain.trim() === '') {
    errors.push('Domain is required');
  } else if (config.domain.includes('://')) {
    errors.push(
      'Domain should not include protocol (e.g., use api.mytens.id, not https://api.mytens.id)'
    );
  }

  if (!config.userManagementHost || config.userManagementHost.trim() === '') {
    errors.push('User Management Host is required');
  } else if (!config.userManagementHost.startsWith('https://')) {
    errors.push('User Management Host must start with https://');
  }

  if (!config.clientId || config.clientId.trim() === '') {
    errors.push('Client ID is required');
  }

  if (!config.clientSecret || config.clientSecret.trim() === '') {
    errors.push('Client Secret is required');
  }

  if (!config.password || config.password.trim() === '') {
    errors.push('Password is required');
  }

  // Return result
  if (errors.length > 0) {
    return Promise.resolve({
      success: false,
      error: errors.join(', '),
    });
  }

  return Promise.resolve({
    success: true,
    data: true,
  });
}

/**
 * Get storage usage statistics
 * @returns Bytes in use and quota bytes
 */
export async function getStorageUsage(): Promise<{
  bytesInUse: number;
  quotaBytes: number;
}> {
  try {
    const bytesInUse = await chrome.storage.sync.getBytesInUse();
    // Chrome sync storage quota is 102,400 bytes
    const quotaBytes = chrome.storage.sync.QUOTA_BYTES || 102400;

    return { bytesInUse, quotaBytes };
  } catch (error) {
    console.error('Failed to get storage usage:', error);
    return { bytesInUse: 0, quotaBytes: 102400 };
  }
}
