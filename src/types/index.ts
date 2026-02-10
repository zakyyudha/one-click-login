// ============================================================================
// Environment & Configuration Types
// ============================================================================

/**
 * Available environments for authentication
 */
export type Environment = 'staging' | 'production';

/**
 * Environment-specific configuration
 */
export interface EnvironmentConfig {
  /** Domain (e.g., api.mytens.id) */
  domain: string;
  /** User management API host */
  userManagementHost: string;
  /** Base64 encoded client ID */
  clientId: string;
  /** Base64 encoded client secret */
  clientSecret: string;
  /** UUID password for authentication */
  password: string;
}

/**
 * User credentials
 */
export interface Credentials {
  /** Username/NIK for login */
  username: string;
}

/**
 * Last used settings for session persistence
 */
export interface LastUsed {
  /** Last selected environment */
  environment: Environment;
  /** Last entered username */
  username: string;
}

/**
 * User Profile Data
 */
export interface UserProfile {
  nik: string;
  fullName: string;
  role: string; // mapped from roleUser
  email: string;
  division: string;
  position: string; // mapped from personaName
}

/**
 * Complete stored configuration
 */
export interface StoredConfig {
  /** Staging environment configuration */
  staging: EnvironmentConfig | null;
  /** Production environment configuration */
  production: EnvironmentConfig | null;
  /** Last used settings */
  lastUsed: LastUsed | null;
  /** Temporary username for change detection */
  tempUsername: string | null;
  /** Active user profiles per environment */
  activeProfiles: Record<Environment, UserProfile | null>;
}

// ============================================================================
// API Response Types
// ============================================================================

/**
 * Response from /v3/auth/generatetoken endpoint
 */
export interface GenerateTokenResponse {
  /** Access token for subsequent login request */
  accessToken: string;
}

/**
 * Response from /v4/auth/login endpoint
 */
export interface LoginResponse {
  /** User access token */
  accessToken: string;
  /** Refresh token for token renewal */
  refreshToken: string;
}

/**
 * Complete login flow response with both generated and login tokens
 */
export interface LoginFlowResponse {
  /** Generated token from step 1 (for GENERATE_TOKEN_COOKIE) */
  generatedToken: string;
  /** Login tokens from step 2 */
  loginData: LoginResponse;
  /** User profile data from step 3 */
  userProfile: UserProfile;
}

/**
 * Generic API error response
 */
export interface ApiErrorResponse {
  success?: boolean;
  code?: number;
  error?: {
    message: string;
    code?: string;
  };
  message?: string;
  details?: {
    eventCode: number;
    message: string;
  };
}

// ============================================================================
// UI State Types
// ============================================================================

/**
 * Login UI state
 */
export interface LoginState {
  /** Whether login is in progress */
  loading: boolean;
  /** Whether login was successful */
  success: boolean;
  /** Error message if login failed */
  error: string | null;
}

/**
 * Config page validation state
 */
export interface ValidationState {
  /** Field-level validation errors */
  errors: Record<string, string>;
  /** Whether config is valid */
  isValid: boolean;
}

// ============================================================================
// Message Types (Background Worker Communication)
// ============================================================================

/**
 * Message types for communication between popup and background worker
 */
export enum MessageAction {
  LOGIN_REQUEST = 'LOGIN_REQUEST',
  LOGIN_RESPONSE = 'LOGIN_RESPONSE',
  GET_CONFIG = 'GET_CONFIG',
  CONFIG_RESPONSE = 'CONFIG_RESPONSE',
  CLEAR_COOKIES = 'CLEAR_COOKIES',
  TEST_CONNECTION = 'TEST_CONNECTION',
  TEST_CONNECTION_RESPONSE = 'TEST_CONNECTION_RESPONSE',
  GET_USER_PROFILE = 'GET_USER_PROFILE',
  USER_PROFILE_RESPONSE = 'USER_PROFILE_RESPONSE',
}

/**
 * Login request message
 */
export interface LoginRequestMessage {
  action: MessageAction.LOGIN_REQUEST;
  payload: {
    environment: Environment;
    username: string;
  };
}

/**
 * Login response message
 */
export interface LoginResponseMessage {
  action: MessageAction.LOGIN_RESPONSE;
  payload: {
    success: boolean;
    error?: string;
    userProfile?: UserProfile;
  };
}

/**
 * Get config request message
 */
export interface GetConfigMessage {
  action: MessageAction.GET_CONFIG;
  payload: {
    environment: Environment;
  };
}

/**
 * Config response message
 */
export interface ConfigResponseMessage {
  action: MessageAction.CONFIG_RESPONSE;
  payload: {
    config: EnvironmentConfig | null;
  };
}

/**
 * Clear cookies request message
 */
export interface ClearCookiesMessage {
  action: MessageAction.CLEAR_COOKIES;
  payload?: {
    environment?: Environment;
  };
}

/**
 * Test connection request message
 */
export interface TestConnectionMessage {
  action: MessageAction.TEST_CONNECTION;
  payload: {
    config: EnvironmentConfig;
  };
}

/**
 * Test connection response message
 */
export interface TestConnectionResponseMessage {
  action: MessageAction.TEST_CONNECTION_RESPONSE;
  payload: {
    success: boolean;
    error?: string;
  };
}

/**
 * Get user profile request message
 */
export interface GetUserProfileMessage {
  action: MessageAction.GET_USER_PROFILE;
  payload: {
    environment: Environment;
  };
}

/**
 * User profile response message
 */
export interface UserProfileResponseMessage {
  action: MessageAction.USER_PROFILE_RESPONSE;
  payload: {
    userProfile: UserProfile | null;
  };
}

/**
 * Union type of all possible messages
 */
export type Message =
  | LoginRequestMessage
  | LoginResponseMessage
  | GetConfigMessage
  | ConfigResponseMessage
  | ClearCookiesMessage
  | TestConnectionMessage
  | TestConnectionResponseMessage
  | GetUserProfileMessage
  | UserProfileResponseMessage;

// ============================================================================
// Cookie Types
// ============================================================================

/**
 * Cookie names used for token storage
 */
export const CookieNames = {
  /** Cookie for storing generate token result */
  GENERATE_TOKEN: 'GENERATE_TOKEN_COOKIE',
  /** Cookie for storing user access token */
  ACCESS_TOKEN: 'ACCESS_TOKEN_COOKIE',
  /** Cookie for storing refresh token */
  REFRESH_TOKEN: 'REFRESH_TOKEN_COOKIE',
} as const;

export type CookieName = (typeof CookieNames)[keyof typeof CookieNames];

/**
 * Cookie configuration for setting cookies
 */
export interface CookieConfig {
  /** Cookie name */
  name: CookieName;
  /** Cookie value */
  value: string;
  /** Cookie domain (e.g., api.mytens.id) */
  domain: string;
  /** Cookie path */
  path?: string;
  /** Whether cookie is secure (HTTPS only) */
  secure?: boolean;
  /** Whether cookie is HTTP only */
  httpOnly?: boolean;
  /** Cookie expiration time (seconds from now) */
  expirationDate?: number;
}

// ============================================================================
// Storage Keys
// ============================================================================

/**
 * Chrome storage keys
 */
export const StorageKeys = {
  /** Staging environment config */
  STAGING_CONFIG: 'staging_config',
  /** Production environment config */
  PRODUCTION_CONFIG: 'production_config',
  /** Last used settings */
  LAST_USED: 'last_used',
  /** Temporary username for change detection */
  TEMP_USERNAME: 'temp_username',
  /** Active user profiles per environment */
  ACTIVE_PROFILES: 'active_profiles',
} as const;

export type StorageKey = (typeof StorageKeys)[keyof typeof StorageKeys];

// ============================================================================
// Utility Types
// ============================================================================

/**
 * Result type for operations that can fail
 */
export type Result<T, E = Error> = { success: true; data: T } | { success: false; error: E };

/**
 * Async result type
 */
export type AsyncResult<T, E = Error> = Promise<Result<T, E>>;

/**
 * Default environment configurations (empty by default)
 * Users must configure credentials via the extension's config page
 */
export const DefaultConfigs: Record<Environment, EnvironmentConfig> = {
  staging: {
    domain: '',
    userManagementHost: '',
    clientId: '',
    clientSecret: '',
    password: '',
  },
  production: {
    domain: '',
    userManagementHost: '',
    clientId: '',
    clientSecret: '',
    password: '',
  },
};
