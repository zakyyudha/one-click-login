import type React from 'react';
import { useEffect, useState } from 'react';
import {
  getEnvironmentConfig,
  saveEnvironmentConfig,
  validateEnvironmentConfig,
} from '@/services/storage';
import type { Environment, EnvironmentConfig, ValidationState } from '@/types';
import { DefaultConfigs, MessageAction } from '@/types';
import { isDebugEnabled, setDebugMode } from '@/utils/logger';

const Config: React.FC = () => {
  const [activeEnv, setActiveEnv] = useState<Environment>('staging');
  const [stagingConfig, setStagingConfig] = useState<EnvironmentConfig>(DefaultConfigs.staging);
  const [productionConfig, setProductionConfig] = useState<EnvironmentConfig>(
    DefaultConfigs.production
  );
  const [validation, setValidation] = useState<ValidationState>({ errors: {}, isValid: true });
  const [saveStatus, setSaveStatus] = useState<{ success: boolean; message: string } | null>(null);
  const [testStatus, setTestStatus] = useState<{
    loading: boolean;
    success: boolean;
    message: string;
  } | null>(null);
  const [debugEnabled, setDebugEnabled] = useState(false);
  const [showSecrets, setShowSecrets] = useState({
    clientId: false,
    clientSecret: false,
    password: false,
  });

  // Function definitions MUST come BEFORE useEffect
  const loadConfigs = async () => {
    try {
      const staging = await getEnvironmentConfig('staging');
      const production = await getEnvironmentConfig('production');

      if (staging) setStagingConfig(staging);
      if (production) setProductionConfig(production);
    } catch (error) {
      console.error('Failed to load configs:', error);
    }
  };

  const loadDebugMode = async () => {
    try {
      const enabled = await isDebugEnabled();
      setDebugEnabled(enabled);
    } catch (error) {
      console.error('Failed to load debug mode:', error);
    }
  };

  // Load configs on mount
  useEffect(() => {
    loadConfigs();
    loadDebugMode();
  }, []); // Empty array - only run once on mount

  const handleDebugToggle = async () => {
    const newValue = !debugEnabled;
    setDebugEnabled(newValue);
    await setDebugMode(newValue);
  };

  const currentConfig = activeEnv === 'staging' ? stagingConfig : productionConfig;
  const setCurrentConfig = activeEnv === 'staging' ? setStagingConfig : setProductionConfig;

  const handleInputChange = (field: keyof EnvironmentConfig, value: string) => {
    setCurrentConfig((prev) => ({ ...prev, [field]: value }));
    // Clear error for this field
    setValidation((prev) => ({
      ...prev,
      errors: { ...prev.errors, [field]: '' },
    }));
    // Clear save status
    setSaveStatus(null);
  };

  const validateConfig = async (config: EnvironmentConfig): Promise<boolean> => {
    const result = await validateEnvironmentConfig(config);

    if (!result.success) {
      setValidation({ errors: { general: result.error }, isValid: false });
      return false;
    }

    setValidation({ errors: {}, isValid: true });
    return true;
  };

  const handleSave = async () => {
    const isValid = await validateConfig(currentConfig);

    if (!isValid) {
      setSaveStatus({ success: false, message: 'Please fix validation errors' });
      return;
    }

    try {
      await saveEnvironmentConfig(activeEnv, currentConfig);
      setSaveStatus({
        success: true,
        message: `${activeEnv === 'staging' ? 'Staging' : 'Production'} configuration saved successfully`,
      });

      // Auto-dismiss success message
      setTimeout(() => setSaveStatus(null), 3000);
    } catch (error) {
      setSaveStatus({
        success: false,
        message: error instanceof Error ? error.message : 'Failed to save configuration',
      });
    }
  };

  const handleTestConnection = async () => {
    const isValid = await validateConfig(currentConfig);

    if (!isValid) {
      setTestStatus({ loading: false, success: false, message: 'Please fix validation errors' });
      return;
    }

    setTestStatus({ loading: true, success: false, message: 'Testing connection...' });

    try {
      const response = await chrome.runtime.sendMessage({
        action: MessageAction.TEST_CONNECTION,
        payload: { config: currentConfig },
      });

      // Handle response wrapper
      const result = response.payload || response;

      if (result.success) {
        setTestStatus({
          loading: false,
          success: true,
          message: 'Connection successful! Configuration is valid.',
        });
      } else {
        setTestStatus({
          loading: false,
          success: false,
          message: result.error || 'Connection test failed',
        });
      }
    } catch (error) {
      setTestStatus({
        loading: false,
        success: false,
        message: error instanceof Error ? error.message : 'Connection test failed',
      });
    }
  };

  const handleReset = () => {
    if (confirm(`Reset ${activeEnv} configuration to defaults?`)) {
      setCurrentConfig(DefaultConfigs[activeEnv]);
      setValidation({ errors: {}, isValid: true });
      setSaveStatus(null);
      setTestStatus(null);
    }
  };

  const handleExport = () => {
    const data = JSON.stringify(
      {
        staging: stagingConfig,
        production: productionConfig,
      },
      null,
      2
    );

    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'one-click-login-config.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const data = JSON.parse(event.target?.result as string);
        if (data.staging) setStagingConfig(data.staging);
        if (data.production) setProductionConfig(data.production);
        setSaveStatus({ success: true, message: 'Configuration imported successfully' });
      } catch (_error) {
        setSaveStatus({ success: false, message: 'Invalid configuration file' });
      }
    };
    reader.readAsText(file);
  };

  const toggleSecret = (field: keyof typeof showSecrets) => {
    setShowSecrets((prev) => ({ ...prev, [field]: !prev[field] }));
  };

  return (
    <div className="min-h-screen bg-gray-50 py-8 px-4">
      <div className="max-w-3xl mx-auto">
        {/* Header */}
        <div className="bg-white rounded-lg shadow-md p-6 mb-6">
          <h1 className="text-3xl font-bold text-gray-800 mb-2">One-Click Login Configuration</h1>
          <p className="text-gray-600">Manage your MyTENS authentication credentials</p>
        </div>

        {/* Environment Tabs */}
        <div className="bg-white rounded-lg shadow-md mb-6">
          <div className="flex border-b border-gray-200">
            <button
              onClick={() => setActiveEnv('staging')}
              className={`flex-1 py-4 px-6 font-medium transition-colors ${
                activeEnv === 'staging'
                  ? 'border-b-2 border-primary-600 text-primary-600'
                  : 'text-gray-600 hover:text-gray-800'
              }`}
            >
              <span className="flex items-center justify-center gap-2">
                <span
                  className={`w-2 h-2 rounded-full ${activeEnv === 'staging' ? 'bg-primary-600' : 'bg-yellow-500'}`}
                />
                Staging Environment
              </span>
            </button>
            <button
              onClick={() => setActiveEnv('production')}
              className={`flex-1 py-4 px-6 font-medium transition-colors ${
                activeEnv === 'production'
                  ? 'border-b-2 border-primary-600 text-primary-600'
                  : 'text-gray-600 hover:text-gray-800'
              }`}
            >
              <span className="flex items-center justify-center gap-2">
                <span
                  className={`w-2 h-2 rounded-full ${activeEnv === 'production' ? 'bg-primary-600' : 'bg-green-500'}`}
                />
                Production Environment
              </span>
            </button>
          </div>

          {/* Configuration Form */}
          <div className="p-6">
            <div className="space-y-4">
              {/* Domain */}
              <div>
                <label className="label-text">
                  Domain
                  <span className="text-error-500 ml-1">*</span>
                </label>
                <input
                  type="text"
                  value={currentConfig.domain}
                  onChange={(e) => handleInputChange('domain', e.target.value)}
                  placeholder="api.mytens.id"
                  className="input-field"
                />
                <p className="text-xs text-gray-500 mt-1">
                  Base domain for cookies (e.g., api.mytens.id)
                </p>
              </div>

              {/* User Management Host */}
              <div>
                <label className="label-text">
                  User Management Host
                  <span className="text-error-500 ml-1">*</span>
                </label>
                <input
                  type="text"
                  value={currentConfig.userManagementHost}
                  onChange={(e) => handleInputChange('userManagementHost', e.target.value)}
                  placeholder="https://api.mytens.id/users-management"
                  className="input-field"
                />
                <p className="text-xs text-gray-500 mt-1">User management API endpoint</p>
              </div>

              {/* Client ID */}
              <div>
                <label className="label-text">
                  Client ID
                  <span className="text-error-500 ml-1">*</span>
                </label>
                <div className="relative">
                  <input
                    type={showSecrets.clientId ? 'text' : 'password'}
                    value={currentConfig.clientId}
                    onChange={(e) => handleInputChange('clientId', e.target.value)}
                    placeholder="Base64 encoded client ID"
                    className="input-field pr-10"
                  />
                  <button
                    onClick={() => toggleSecret('clientId')}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  >
                    {showSecrets.clientId ? (
                      <svg
                        className="w-5 h-5"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21"
                        />
                      </svg>
                    ) : (
                      <svg
                        className="w-5 h-5"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                        />
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
                        />
                      </svg>
                    )}
                  </button>
                </div>
                <p className="text-xs text-gray-500 mt-1">Base64 encoded client identifier</p>
              </div>

              {/* Client Secret */}
              <div>
                <label className="label-text">
                  Client Secret
                  <span className="text-error-500 ml-1">*</span>
                </label>
                <div className="relative">
                  <input
                    type={showSecrets.clientSecret ? 'text' : 'password'}
                    value={currentConfig.clientSecret}
                    onChange={(e) => handleInputChange('clientSecret', e.target.value)}
                    placeholder="Base64 encoded client secret"
                    className="input-field pr-10"
                  />
                  <button
                    onClick={() => toggleSecret('clientSecret')}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  >
                    {showSecrets.clientSecret ? (
                      <svg
                        className="w-5 h-5"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21"
                        />
                      </svg>
                    ) : (
                      <svg
                        className="w-5 h-5"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                        />
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
                        />
                      </svg>
                    )}
                  </button>
                </div>
                <p className="text-xs text-gray-500 mt-1">Base64 encoded client secret key</p>
              </div>

              {/* Password */}
              <div>
                <label className="label-text">
                  Password
                  <span className="text-error-500 ml-1">*</span>
                </label>
                <div className="relative">
                  <input
                    type={showSecrets.password ? 'text' : 'password'}
                    value={currentConfig.password}
                    onChange={(e) => handleInputChange('password', e.target.value)}
                    placeholder="UUID password"
                    className="input-field pr-10"
                  />
                  <button
                    onClick={() => toggleSecret('password')}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  >
                    {showSecrets.password ? (
                      <svg
                        className="w-5 h-5"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21"
                        />
                      </svg>
                    ) : (
                      <svg
                        className="w-5 h-5"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                        />
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
                        />
                      </svg>
                    )}
                  </button>
                </div>
                <p className="text-xs text-gray-500 mt-1">
                  UUID format password for authentication
                </p>
              </div>

              {/* Validation Errors */}
              {validation.errors.general && (
                <div className="p-3 bg-error-50 border border-error-200 rounded-lg">
                  <p className="text-error-700 text-sm">{validation.errors.general}</p>
                </div>
              )}

              {/* Save Status */}
              {saveStatus && (
                <div
                  className={`p-3 border rounded-lg ${
                    saveStatus.success
                      ? 'bg-success-50 border-success-200'
                      : 'bg-error-50 border-error-200'
                  }`}
                >
                  <p
                    className={`text-sm ${saveStatus.success ? 'text-success-700' : 'text-error-700'}`}
                  >
                    {saveStatus.message}
                  </p>
                </div>
              )}

              {/* Test Status */}
              {testStatus && (
                <div
                  className={`p-3 border rounded-lg ${
                    testStatus.loading
                      ? 'bg-gray-50 border-gray-200'
                      : testStatus.success
                        ? 'bg-success-50 border-success-200'
                        : 'bg-error-50 border-error-200'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    {testStatus.loading && (
                      <svg className="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24">
                        <circle
                          className="opacity-25"
                          cx="12"
                          cy="12"
                          r="10"
                          stroke="currentColor"
                          strokeWidth="4"
                        />
                        <path
                          className="opacity-75"
                          fill="currentColor"
                          d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                        />
                      </svg>
                    )}
                    <p
                      className={`text-sm ${
                        testStatus.loading
                          ? 'text-gray-700'
                          : testStatus.success
                            ? 'text-success-700'
                            : 'text-error-700'
                      }`}
                    >
                      {testStatus.message}
                    </p>
                  </div>
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex gap-3 pt-4">
                <button onClick={handleSave} className="btn-primary flex-1">
                  <span className="flex items-center justify-center gap-2">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V4"
                      />
                    </svg>
                    Save Configuration
                  </span>
                </button>
                <button
                  onClick={handleTestConnection}
                  disabled={testStatus?.loading}
                  className="btn-secondary flex-1"
                >
                  <span className="flex items-center justify-center gap-2">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
                      />
                    </svg>
                    Test Connection
                  </span>
                </button>
              </div>

              <div className="flex gap-3">
                <button onClick={handleReset} className="btn-secondary flex-1">
                  Reset to Defaults
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Debug Mode Section */}
        <div className="bg-white rounded-lg shadow-md p-6 mb-6">
          <h2 className="text-lg font-semibold text-gray-800 mb-4">Developer Settings</h2>
          <div className="flex items-center justify-between">
            <div>
              <label className="text-sm font-medium text-gray-700">Debug Mode</label>
              <p className="text-xs text-gray-500 mt-1">
                Enable verbose console logging for troubleshooting
              </p>
            </div>
            <button
              onClick={handleDebugToggle}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                debugEnabled ? 'bg-primary-600' : 'bg-gray-200'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                  debugEnabled ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>
          {debugEnabled && (
            <div className="mt-3 p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
              <p className="text-xs text-yellow-800">
                🔧 Debug mode is <strong>enabled</strong>. Check the browser console for detailed
                logs.
              </p>
            </div>
          )}
        </div>

        {/* Import/Export Section */}
        <div className="bg-white rounded-lg shadow-md p-6">
          <h2 className="text-lg font-semibold text-gray-800 mb-4">Import/Export Configuration</h2>
          <div className="flex gap-3">
            <button onClick={handleExport} className="btn-secondary flex-1">
              <span className="flex items-center justify-center gap-2">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"
                  />
                </svg>
                Export Config
              </span>
            </button>
            <label className="btn-secondary flex-1 cursor-pointer">
              <span className="flex items-center justify-center gap-2">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12"
                  />
                </svg>
                Import Config
              </span>
              <input type="file" accept=".json" onChange={handleImport} className="hidden" />
            </label>
          </div>
          <p className="text-xs text-gray-500 mt-3">
            Export your configuration for backup or import a previously saved configuration.
          </p>
        </div>

        {/* Footer */}
        <div className="mt-6 text-center text-sm text-gray-500">
          <p>One-Click Login v1.0.0</p>
          <p className="mt-1">Credentials are stored securely using Chrome's encrypted storage</p>
        </div>
      </div>
    </div>
  );
};

export default Config;
