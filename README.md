# One-Click Login Chrome Extension

[![GitHub](https://img.shields.io/badge/source-GitHub-181717?logo=github)](https://github.com/zakyyudha/one-click-login)
[![Release](https://img.shields.io/github/v/release/zakyyudha/one-click-login)](https://github.com/zakyyudha/one-click-login/releases)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

Automate the login flow for MyTENS applications with environment switching between staging and production.

**Source**: [https://github.com/zakyyudha/one-click-login](https://github.com/zakyyudha/one-click-login)

## Features

- 🚀 **One-Click Authentication**: Automate the two-step login process (generateToken → login)
- 🔄 **Environment Switching**: Seamlessly switch between staging and production environments
- 🔐 **Secure Credential Storage**: Chrome storage API with encryption
- 🎨 **Modern UI**: Interactive interface built with React and Tailwind CSS
- ⚡ **Fast & Efficient**: Optimized build with Vite

## Installation

### Development Setup

1. **Clone the repository**

   ```bash
   git clone https://github.com/zakyyudha/one-click-login.git
   cd one-click-login
   ```

2. **Install dependencies**

   ```bash
   pnpm install
   ```

3. **Build the extension**

   ```bash
   # Development build with watch mode
   pnpm dev

   # Production build
   pnpm build
   ```

4. **Load in Chrome**
   - Open Chrome and navigate to `chrome://extensions/`
   - Enable "Developer mode" (toggle in top right)
   - Click "Load unpacked"
   - Select the `dist/` directory

## Usage

### Initial Configuration

1. Click the extension icon in Chrome toolbar
2. Click "Configure Credentials" to open the config page
3. Enter credentials for both staging and production environments:
   - Domain
   - User Management Host
   - Client ID
   - Client Secret
   - Password
4. Click "Save" for each environment

### Login Process

1. Click the extension icon
2. Select environment (Staging or Production)
3. Enter your NIK (username)
4. Click "Login"
5. Extension will automatically:
   - Generate authentication token
   - Complete login flow
   - Store tokens in cookies

## Development

### Project Structure

```
one-click-login/
├── src/
│   ├── popup/              # Popup UI
│   ├── config/             # Configuration page
│   ├── background/         # Service worker
│   ├── services/           # API & Storage services
│   ├── types/              # TypeScript types
│   └── utils/              # Utility functions
├── public/
│   ├── manifest.json       # Extension manifest
│   └── icons/              # Extension icons
└── dist/                   # Build output
```

### Available Scripts

- `pnpm dev` - Development build with watch mode
- `pnpm build` - Production build
- `pnpm type-check` - TypeScript type checking

**Note**: This project uses **pnpm** for faster, more efficient package management.

### Technology Stack

- **React 18** - UI framework
- **TypeScript** - Type safety
- **Vite** - Build tool
- **Tailwind CSS** - Styling
- **Chrome Extension API** - Browser integration

## Architecture

### Authentication Flow

1. **Generate Token**
   - POST to `/v3/auth/generatetoken`
   - Body: `{ clientId, clientSecret }`
   - Returns: `{ data: { accessToken } }`

2. **Login**
   - POST to `/v4/auth/login`
   - Headers: `Authorization: Bearer <generateToken>`
   - Body: `{ username, password }`
   - Returns: `{ data: { accessToken, refreshToken } }`

3. **Token Storage**
   - `GENERATE_TOKEN_COOKIE` - Token from step 1
   - `ACCESS_TOKEN_COOKIE` - Access token from step 2
   - `REFRESH_TOKEN_COOKIE` - Refresh token from step 2

### Components

- **Popup**: Main UI for login interaction
- **Config Page**: Credential management interface
- **Background Service Worker**: Authentication orchestration
- **Storage Service**: Chrome storage wrapper
- **API Service**: HTTP request handling

## Security

- Credentials stored using Chrome's encrypted storage API
- HTTPS-only API communication
- Secure cookie flags (HttpOnly, Secure)
- Input validation and XSS protection

## License

MIT

## Support

For issues or questions, please open an issue on GitHub.
