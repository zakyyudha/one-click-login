import type {
  AsyncResult,
  Environment,
  EnvironmentConfig,
  GenerateTokenResponse,
  LoginFlowResponse,
  LoginResponse,
  Result,
  UserProfile,
} from '@/types';
import { capitalize } from '@/utils/helper';
import { debugLogSync, errorLog, successLog } from '@/utils/logger';
import { getEnvironmentConfig } from './storage';

/**
 * Raw API response wrapper from MyTENS API
 */
interface ApiResponse<T> {
  success: boolean;
  code: number;
  message: string;
  data: T;
  details?: {
    eventCode: number;
    message: string;
  };
}

/**
 * API Service
 * Handles authentication flow with MyTENS API
 */

/**
 * HTTP request timeout in milliseconds
 */
const REQUEST_TIMEOUT = 30000; // 30 seconds

/**
 * Make HTTP request with timeout
 */
async function fetchWithTimeout(
  url: string,
  options: RequestInit,
  timeout = REQUEST_TIMEOUT
): Promise<Response> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeout);

  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
    });
    clearTimeout(timeoutId);
    return response;
  } catch (error) {
    clearTimeout(timeoutId);
    if (error instanceof Error && error.name === 'AbortError') {
      throw new Error('Request timeout - please check your connection');
    }
    throw error;
  }
}

/**
 * Generate authentication token
 * Step 1 of two-step authentication flow
 *
 * @param config - Environment configuration
 * @returns Generate token response or error
 */
export async function generateToken(
  config: EnvironmentConfig
): AsyncResult<GenerateTokenResponse, string> {
  try {
    const url = `${config.userManagementHost}/v3/auth/generatetoken`;

    debugLogSync('API', `🔑 Calling generateToken: ${url}`);
    debugLogSync('API', 'Request config:', {
      clientId: `${config.clientId.substring(0, 10)}...`,
      clientSecret: '***REDACTED***',
    });

    const response = await fetchWithTimeout(url, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        clientId: config.clientId,
        clientSecret: config.clientSecret,
      }),
    });

    debugLogSync('API', `Response status: ${response.status} ${response.statusText}`);

    const apiResponse = (await response.json()) as ApiResponse<GenerateTokenResponse>;

    debugLogSync('API', 'Response body:', {
      success: apiResponse.success,
      code: apiResponse.code,
      message: apiResponse.message,
      hasAccessToken: !!apiResponse.data?.accessToken,
      tokenPreview: `${apiResponse.data?.accessToken?.substring(0, 20)}...`,
    });

    // Check both HTTP status AND response body success field
    if (!response.ok || !apiResponse.success) {
      const errorMessage =
        apiResponse.message ||
        apiResponse.details?.message ||
        `HTTP ${response.status}: ${response.statusText}`;

      errorLog('API', '❌ Token generation failed', {
        httpOk: response.ok,
        apiSuccess: apiResponse.success,
        errorMessage,
        details: apiResponse.details,
      });

      return {
        success: false,
        error: `Token generation failed: ${errorMessage}`,
      };
    }

    if (!apiResponse.data?.accessToken) {
      errorLog('API', '❌ Missing accessToken in response', apiResponse);
      return {
        success: false,
        error: 'Invalid response: missing access token',
      };
    }

    successLog('API', '✅ Token generated successfully');

    // Return only the data payload, unwrapping the API response wrapper
    return {
      success: true,
      data: apiResponse.data,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    errorLog('API', '❌ Network error during token generation', error);
    return {
      success: false,
      error: `Network error during token generation: ${message}`,
    };
  }
}

/**
 * Login with generated token
 * Step 2 of two-step authentication flow
 *
 * @param token - Access token from generateToken
 * @param config - Environment configuration
 * @param username - User's NIK/username
 * @returns Login response or error
 */
export async function login(
  token: string,
  config: EnvironmentConfig,
  username: string
): AsyncResult<LoginResponse, string> {
  try {
    const url = `${config.userManagementHost}/v4/auth/login`;

    const response = await fetchWithTimeout(url, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        username: username,
        password: config.password,
      }),
    });

    const apiResponse = (await response.json()) as ApiResponse<LoginResponse>;

    // Check both HTTP status AND response body success field
    if (!response.ok || !apiResponse.success) {
      const errorMessage =
        apiResponse.message ||
        apiResponse.details?.message ||
        `HTTP ${response.status}: ${response.statusText}`;

      return {
        success: false,
        error: `Login failed: ${errorMessage}`,
      };
    }

    if (!apiResponse.data?.accessToken || !apiResponse.data?.refreshToken) {
      return {
        success: false,
        error: 'Invalid response: missing tokens',
      };
    }

    // Return only the data payload, unwrapping the API response wrapper
    return {
      success: true,
      data: apiResponse.data,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return {
      success: false,
      error: `Network error during login: ${message}`,
    };
  }
}

/**
 * Get user profile
 * Step 3: Fetch profile data
 */
export async function getUserProfile(
  token: string,
  config: EnvironmentConfig
): AsyncResult<UserProfile, string> {
  try {
    const url = `${config.userManagementHost}/v3/profile`;

    const response = await fetchWithTimeout(url, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${token}`,
      },
    });

    const apiResponse = (await response.json()) as any;

    if (!response.ok) {
      return {
        success: false,
        error: `Failed to fetch profile: ${response.status}`,
      };
    }

    const data = apiResponse.data || apiResponse;

    const profile: UserProfile = {
      nik: data.metaData.nik,
      fullName: data.metaData.fullName,
      email: data.metaData.email,
      role: capitalize(data.metaData.role.roleName),
      division: data.metaData.division,
      position: data.metaData.jobTitle,
    };

    return {
      success: true,
      data: profile,
    };
  } catch (_error) {
    return {
      success: false,
      error: 'Failed to parse profile data',
    };
  }
}

/**
 * Execute complete login flow
 * Orchestrates: generateToken → login → getUserProfile
 *
 * @param env - Target environment
 * @param username - User's NIK/username
 * @returns Login tokens, generated token, and user profile
 */
export async function executeLoginFlow(
  env: Environment,
  username: string
): AsyncResult<LoginFlowResponse, string> {
  try {
    debugLogSync('FLOW', `🚀 Starting login flow: ${env} / ${username}`);

    // Validate username
    if (!username || username.trim() === '') {
      errorLog('FLOW', '❌ Validation failed: empty username');
      return {
        success: false,
        error: 'Username is required',
      };
    }

    // Get environment configuration
    debugLogSync('FLOW', `Loading ${env} configuration...`);
    const config = await getEnvironmentConfig(env);
    if (!config) {
      errorLog('FLOW', `❌ No configuration found for ${env}`);
      return {
        success: false,
        error: `${env} environment is not configured. Please configure in settings.`,
      };
    }

    debugLogSync('FLOW', 'Config loaded:', {
      domain: config.domain,
      userManagementHost: config.userManagementHost,
    });

    // Step 1: Generate token
    debugLogSync('FLOW', '📍 Step 1/3: Generating token...');
    const tokenResult = await generateToken(config);
    if (!tokenResult.success) {
      errorLog('FLOW', '❌ Step 1 failed', tokenResult.error);
      return {
        success: false,
        error: tokenResult.error,
      };
    }

    successLog('FLOW', '✅ Step 1/3 complete');
    const generatedToken = tokenResult.data.accessToken;

    // Step 2: Login with generated token
    debugLogSync('FLOW', '📍 Step 2/3: Logging in...');
    const loginResult = await login(generatedToken, config, username);
    if (!loginResult.success) {
      errorLog('FLOW', '❌ Step 2 failed', loginResult.error);
      return {
        success: false,
        error: loginResult.error,
      };
    }

    successLog('FLOW', `✅ Step 2/3 complete`);
    const loginData = loginResult.data;

    // Step 3: Get User Profile
    debugLogSync('FLOW', '📍 Step 3/3: Fetching user profile...');
    // Use the ACCESS_TOKEN from login to fetch profile
    const profileResult = await getUserProfile(loginData.accessToken, config);

    if (!profileResult.success) {
      console.warn('Failed to fetch profile:', profileResult.error);
    }

    const userProfile = profileResult.success
      ? profileResult.data
      : {
          nik: username,
          fullName: 'Unknown',
          role: 'Unknown',
          email: '',
          division: '',
          position: '',
        };

    successLog('FLOW', `✅ Login flow complete for ${username} on ${env}`);

    // Return all data
    const returnValue: Result<LoginFlowResponse, string> = {
      success: true,
      data: {
        generatedToken: generatedToken,
        loginData: loginData,
        userProfile: userProfile,
      },
    };

    return returnValue;
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    errorLog('FLOW', '❌ Login flow exception', error);
    return {
      success: false,
      error: `Login flow failed: ${message}`,
    };
  }
}

/**
 * Test connection to API endpoint
 * Used for validating configuration in config page
 *
 * @param config - Configuration to test
 * @returns Success or error message
 */
export async function testConnection(config: EnvironmentConfig): AsyncResult<boolean, string> {
  try {
    debugLogSync('TEST', '🧪 Starting connection test...');
    debugLogSync('TEST', 'Config:', {
      domain: config.domain,
      userManagementHost: config.userManagementHost,
      hasClientId: !!config.clientId,
      hasClientSecret: !!config.clientSecret,
      hasPassword: !!config.password,
    });

    // Simply test the generateToken endpoint
    const result = await generateToken(config);

    debugLogSync('TEST', 'generateToken result:', {
      success: result.success,
      hasData: result.success ? !!result.data : false,
      error: !result.success ? result.error : undefined,
    });

    if (result.success) {
      successLog('TEST', '✅ Connection test PASSED - credentials valid');
      return {
        success: true,
        data: true,
      };
    } else {
      errorLog('TEST', '❌ Connection test FAILED', result.error);
      return {
        success: false,
        error: result.error,
      };
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    errorLog('TEST', '❌ Connection test exception', error);
    return {
      success: false,
      error: `Connection test failed: ${message}`,
    };
  }
}
