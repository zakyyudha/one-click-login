import { executeLoginFlow, testConnection } from '@/services/api';
import {
  getActiveProfile,
  getEnvironmentConfig,
  getTempUsername,
  saveActiveProfile,
  saveTempUsername,
} from '@/services/storage';
import type {
  ConfigResponseMessage,
  Environment,
  GetConfigMessage,
  GetUserProfileMessage,
  LoginRequestMessage,
  LoginResponse,
  LoginResponseMessage,
  Message,
  TestConnectionMessage,
  TestConnectionResponseMessage,
  UserProfileResponseMessage,
} from '@/types';
import { CookieNames, MessageAction } from '@/types';

/**
 * Background Service Worker
 * Handles authentication orchestration and cookie management
 */

console.log('Background service worker loaded');

/**
 * Set authentication cookies for the environment
 */
async function setAuthCookies(
  env: Environment,
  generateToken: string,
  loginData: LoginResponse
): Promise<void> {
  // Get config to find the domain
  const config = await getEnvironmentConfig(env);
  if (!config || !config.domain) {
    console.error(`Cannot set cookies: No configuration or domain found for ${env}`);
    return;
  }

  const domain = config.domain;
  const expirationDate = Math.floor(Date.now() / 1000) + 86400 * 7; // 7 days

  const cookies = [
    {
      name: CookieNames.GENERATE_TOKEN,
      value: generateToken,
    },
    {
      name: CookieNames.ACCESS_TOKEN,
      value: loginData.accessToken,
    },
    {
      name: CookieNames.REFRESH_TOKEN,
      value: loginData.refreshToken,
    },
  ];

  // Set all cookies
  for (const cookie of cookies) {
    try {
      await chrome.cookies.set({
        url: `https://${domain}`,
        name: cookie.name,
        value: cookie.value,
        domain: domain,
        path: '/',
        secure: true,
        sameSite: 'no_restriction',
        expirationDate: expirationDate,
      });
      console.log(`Cookie set: ${cookie.name} for ${domain}`);
    } catch (error) {
      console.error(`Failed to set cookie ${cookie.name}:`, error);
      throw new Error(`Failed to set ${cookie.name} cookie`);
    }
  }
}

/**
 * Clear authentication cookies for the environment
 */
async function clearAuthCookies(env?: Environment): Promise<void> {
  const environments: Environment[] = env ? [env] : ['staging', 'production'];

  for (const environment of environments) {
    const config = await getEnvironmentConfig(environment);
    if (!config || !config.domain) continue;

    const domain = config.domain;
    const cookieNames = Object.values(CookieNames);

    for (const cookieName of cookieNames) {
      try {
        await chrome.cookies.remove({
          url: `https://${domain}`,
          name: cookieName,
        });
        console.log(`Cookie cleared: ${cookieName} for ${domain}`);
      } catch (error) {
        console.error(`Failed to clear cookie ${cookieName}:`, error);
      }
    }
  }
}

/**
 * Handle username change detection
 * If username changed, clear old cookies
 */
async function handleUsernameChange(username: string, env: Environment): Promise<void> {
  const tempUsername = await getTempUsername();

  if (tempUsername && tempUsername !== username) {
    console.log(`Username changed from ${tempUsername} to ${username}, clearing cookies`);
    await clearAuthCookies(env);
  }

  // Update temp username
  await saveTempUsername(username);
}

/**
 * Handle login request from popup
 */
async function handleLoginRequest(
  message: LoginRequestMessage,
  _sender: chrome.runtime.MessageSender
): Promise<LoginResponseMessage> {
  try {
    const { environment, username } = message.payload;

    console.log(`Login request for ${environment} with username: ${username}`);

    // Check for username change
    await handleUsernameChange(username, environment);

    // Execute login flow (returns both generated token and login tokens)
    const result = await executeLoginFlow(environment, username);

    console.log('🔍 DEBUG: executeLoginFlow result:', {
      success: result.success,
      hasData: result.success ? !!result.data : false,
      dataKeys: result.success && result.data ? Object.keys(result.data) : 'NO DATA',
      error: !result.success ? result.error : undefined,
    });

    if (!result.success) {
      return {
        action: MessageAction.LOGIN_RESPONSE,
        payload: {
          success: false,
          error: result.error,
        },
      };
    }

    // Debug: Check what we received
    console.log('🔍 DEBUG: result.data structure:', result.data);

    // Extract tokens from result
    const { generatedToken, loginData, userProfile } = result.data;

    console.log('🔍 DEBUG: Extracted tokens:', {
      hasGeneratedToken: !!generatedToken,
      hasLoginData: !!loginData,
      hasUserProfile: !!userProfile,
      loginDataKeys: loginData ? Object.keys(loginData) : 'NO LOGIN DATA',
    });

    // Set cookies with both tokens
    await setAuthCookies(environment, generatedToken, loginData);

    // Save active profile
    if (userProfile) {
      await saveActiveProfile(environment, userProfile);
    }

    console.log(`Login successful for ${environment}`);

    return {
      action: MessageAction.LOGIN_RESPONSE,
      payload: {
        success: true,
        userProfile,
      },
    };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    console.error('Login request error:', error);

    return {
      action: MessageAction.LOGIN_RESPONSE,
      payload: {
        success: false,
        error: errorMessage,
      },
    };
  }
}

/**
 * Handle get config request
 */
async function handleGetConfig(message: GetConfigMessage): Promise<ConfigResponseMessage> {
  try {
    const { environment } = message.payload;
    const config = await getEnvironmentConfig(environment);

    return {
      action: MessageAction.CONFIG_RESPONSE,
      payload: {
        config,
      },
    };
  } catch (error) {
    console.error('Get config error:', error);
    return {
      action: MessageAction.CONFIG_RESPONSE,
      payload: {
        config: null,
      },
    };
  }
}

/**
 * Handle clear cookies request
 */
async function handleClearCookies(message: Message): Promise<void> {
  try {
    const env =
      'payload' in message && message.payload && 'environment' in message.payload
        ? (message.payload as { environment?: Environment }).environment
        : undefined;

    await clearAuthCookies(env);
    console.log('Cookies cleared successfully');
  } catch (error) {
    console.error('Clear cookies error:', error);
  }
}

/**
 * Handle test connection request
 */
async function handleTestConnection(
  message: TestConnectionMessage
): Promise<TestConnectionResponseMessage> {
  try {
    const { config } = message.payload;
    const result = await testConnection(config);

    return {
      action: MessageAction.TEST_CONNECTION_RESPONSE,
      payload: {
        success: result.success,
        error: result.success ? undefined : result.error,
      },
    };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return {
      action: MessageAction.TEST_CONNECTION_RESPONSE,
      payload: {
        success: false,
        error: errorMessage,
      },
    };
  }
}

/**
 * Handle get user profile request
 */
async function handleGetUserProfile(
  message: GetUserProfileMessage
): Promise<UserProfileResponseMessage> {
  try {
    const { environment } = message.payload;
    const userProfile = await getActiveProfile(environment);

    return {
      action: MessageAction.USER_PROFILE_RESPONSE,
      payload: {
        userProfile,
      },
    };
  } catch (error) {
    console.error('Get user profile error:', error);
    return {
      action: MessageAction.USER_PROFILE_RESPONSE,
      payload: {
        userProfile: null,
      },
    };
  }
}

/**
 * Message listener - main entry point for all messages
 */
chrome.runtime.onMessage.addListener(
  (
    message: Message,
    sender: chrome.runtime.MessageSender,
    sendResponse: (response: any) => void
  ) => {
    console.log('Received message:', message.action);

    // Handle different message types
    (async () => {
      try {
        switch (message.action) {
          case MessageAction.LOGIN_REQUEST: {
            const loginResponse = await handleLoginRequest(message, sender);
            sendResponse(loginResponse);
            break;
          }

          case MessageAction.GET_CONFIG: {
            const configResponse = await handleGetConfig(message);
            sendResponse(configResponse);
            break;
          }

          case MessageAction.GET_USER_PROFILE: {
            const profileResponse = await handleGetUserProfile(message);
            sendResponse(profileResponse);
            break;
          }

          case MessageAction.CLEAR_COOKIES:
            await handleClearCookies(message);
            sendResponse({ success: true });
            break;

          case MessageAction.TEST_CONNECTION: {
            const testResponse = await handleTestConnection(message);
            sendResponse(testResponse);
            break;
          }

          default:
            console.warn('Unknown message action:', message);
            sendResponse({ error: 'Unknown action' });
        }
      } catch (error) {
        console.error('Message handler error:', error);
        sendResponse({ error: 'Internal error' });
      }
    })();

    // Return true to indicate async response
    return true;
  }
);

/**
 * Extension installed/updated listener
 */
chrome.runtime.onInstalled.addListener((details) => {
  console.log('Extension installed/updated:', details.reason);

  if (details.reason === 'install') {
    console.log('First install - welcome!');
    // Could open config page on first install
    // chrome.runtime.openOptionsPage();
  } else if (details.reason === 'update') {
    console.log('Extension updated');
  }
});

/**
 * Keep service worker alive (Chrome may terminate idle workers)
 */
chrome.runtime.onStartup.addListener(() => {
  console.log('Browser startup - service worker active');
});
