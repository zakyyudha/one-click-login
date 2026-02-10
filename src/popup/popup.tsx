import type React from 'react';
import { useEffect, useState } from 'react';
import { getLastUsed, saveLastUsed } from '@/services/storage';
import type { Environment, LoginState, UserProfile } from '@/types';
import { MessageAction } from '@/types';

const Popup: React.FC = () => {
  const [environment, setEnvironment] = useState<Environment>('staging');
  const [username, setUsername] = useState('');
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [loginState, setLoginState] = useState<LoginState>({
    loading: false,
    success: false,
    error: null,
  });

  // Function definitions MUST come BEFORE useEffect hooks
  const loadLastUsed = async () => {
    try {
      const lastUsed = await getLastUsed();
      if (lastUsed) {
        setEnvironment(lastUsed.environment);
        setUsername(lastUsed.username);
      }
    } catch (error) {
      console.error('Failed to load last used settings:', error);
    }
  };

  const loadUserProfile = async () => {
    try {
      const response = await chrome.runtime.sendMessage({
        action: MessageAction.GET_USER_PROFILE,
        payload: { environment },
      });

      const result = response.payload || response;
      setUserProfile(result.userProfile || null);
    } catch (error) {
      console.error('Failed to load user profile:', error);
      setUserProfile(null);
    }
  };

  // Load last used settings on mount
  useEffect(() => {
    loadLastUsed();
  }, []); // Empty array - only run once on mount

  // Reload profile when environment changes
  useEffect(() => {
    loadUserProfile();
  }, [environment]); // Depend on environment, not the function

  // Auto-dismiss success message
  useEffect(() => {
    if (loginState.success) {
      const timer = setTimeout(() => {
        setLoginState((prev) => ({ ...prev, success: false }));
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [loginState.success]);

  const handleEnvironmentChange = async (newEnv: Environment) => {
    setEnvironment(newEnv);
    if (username) {
      await saveLastUsed(newEnv, username);
    }
  };

  const handleUsernameChange = async (newUsername: string) => {
    setUsername(newUsername);
    if (newUsername) {
      await saveLastUsed(environment, newUsername);
    }
  };

  const handleLogin = async () => {
    if (!username.trim()) {
      setLoginState({
        loading: false,
        success: false,
        error: 'Please enter your NIK',
      });
      return;
    }

    setLoginState({
      loading: true,
      success: false,
      error: null,
    });

    try {
      // Send login request to background worker
      const response = await chrome.runtime.sendMessage({
        action: MessageAction.LOGIN_REQUEST,
        payload: {
          environment,
          username: username.trim(),
        },
      });

      // Handle response
      const result = response.payload || response;

      if (result.success) {
        // Save last used settings
        await saveLastUsed(environment, username);

        // Update profile
        if (result.userProfile) {
          setUserProfile(result.userProfile);
        }

        // Show success state
        setLoginState({
          loading: false,
          success: true,
          error: null,
        });
      } else {
        setLoginState({
          loading: false,
          success: false,
          error: result.error || 'Login failed',
        });
      }
    } catch (error) {
      setLoginState({
        loading: false,
        success: false,
        error: error instanceof Error ? error.message : 'An error occurred',
      });
    }
  };

  const openConfigPage = () => {
    chrome.runtime.openOptionsPage();
  };

  return (
    <div className="w-[360px] bg-white p-6 font-sans">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-800 mb-1">One-Click Login</h1>
        <p className="text-sm text-gray-600">MyTENS Authentication</p>
      </div>

      {/* User Profile Display */}
      {userProfile && (
        <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded-lg">
          <div className="flex items-start gap-3">
            <div className="flex-shrink-0 bg-blue-200 rounded-full p-2 mt-1">
              <svg
                className="w-4 h-4 text-blue-700"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
                />
              </svg>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-gray-900 truncate">{userProfile.fullName}</p>
              <p className="text-xs text-gray-600 truncate">{userProfile.role}</p>
              <p className="text-xs text-gray-500 truncate mt-1">NIK: {userProfile.nik}</p>
            </div>
          </div>
        </div>
      )}

      {/* Environment Selector */}
      <div className="mb-4">
        <label className="label-text">Environment</label>
        <div className="flex gap-2">
          <button
            onClick={() => handleEnvironmentChange('staging')}
            className={`flex-1 py-2 px-4 rounded-lg font-medium transition-all duration-200 ${
              environment === 'staging'
                ? 'bg-primary-600 text-white shadow-sm'
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
            disabled={loginState.loading}
          >
            <span className="flex items-center justify-center gap-2">
              <span
                className={`w-2 h-2 rounded-full ${
                  environment === 'staging' ? 'bg-white' : 'bg-yellow-500'
                }`}
              />
              Staging
            </span>
          </button>
          <button
            onClick={() => handleEnvironmentChange('production')}
            className={`flex-1 py-2 px-4 rounded-lg font-medium transition-all duration-200 ${
              environment === 'production'
                ? 'bg-primary-600 text-white shadow-sm'
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
            disabled={loginState.loading}
          >
            <span className="flex items-center justify-center gap-2">
              <span
                className={`w-2 h-2 rounded-full ${
                  environment === 'production' ? 'bg-white' : 'bg-green-500'
                }`}
              />
              Production
            </span>
          </button>
        </div>
      </div>

      {/* NIK Input */}
      <div className="mb-4">
        <label className="label-text">NIK (Username)</label>
        <div className="relative">
          <input
            type="text"
            value={username}
            onChange={(e) => handleUsernameChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && username.trim()) {
                handleLogin();
              }
            }}
            placeholder="Enter your NIK"
            className="input-field"
            disabled={loginState.loading}
          />
          {username && !loginState.loading && (
            <button
              onClick={() => handleUsernameChange('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </button>
          )}
        </div>
      </div>

      {/* Success Message */}
      {loginState.success && (
        <div className="mb-4 p-3 bg-success-50 border border-success-200 rounded-lg animate-fade-in">
          <div className="flex items-center gap-2 text-success-700">
            <svg
              className="w-5 h-5 flex-shrink-0"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
            <p className="text-sm font-medium">Login successful!</p>
          </div>
        </div>
      )}

      {/* Error Message */}
      {loginState.error && (
        <div className="mb-4 p-3 bg-error-50 border border-error-200 rounded-lg">
          <div className="flex items-start gap-2 text-error-700">
            <svg
              className="w-5 h-5 flex-shrink-0 mt-0.5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
            <p className="text-sm">{loginState.error}</p>
          </div>
        </div>
      )}

      {/* Login Button */}
      <button
        onClick={handleLogin}
        disabled={loginState.loading || !username.trim()}
        className="btn-primary w-full mb-3"
      >
        <span className="flex items-center justify-center gap-2">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M11 16l-4-4m0 0l4-4m-4 4h14m-5 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h7a3 3 0 013 3v1"
            />
          </svg>
          {loginState.loading ? 'Logging in...' : 'Login'}
        </span>
      </button>

      {/* Config Button */}
      <button onClick={openConfigPage} className="btn-secondary w-full">
        Configure Credentials
      </button>

      {/* Footer */}
      <div className="mt-4 pt-4 border-t border-gray-200">
        <p className="text-xs text-gray-500 text-center">
          {environment === 'staging' ? 'Staging' : 'Production'} Environment
        </p>
      </div>
    </div>
  );
};

export default Popup;
