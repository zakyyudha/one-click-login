# Security Guidelines

## Credential Management

### ⚠️ NEVER commit real credentials to the repository

This Chrome extension handles sensitive authentication credentials. Follow these guidelines:

### For Development:

1. **Copy `.env.example` to `.env.local`** and add your real credentials
2. `.env.local` is in `.gitignore` and will NOT be committed
3. Use the extension's **Config Page** to manage credentials (recommended)

### Environment Variables (Optional):

While the extension primarily uses the config page, you can optionally use environment variables during development:

```bash
# Copy example file
cp .env.example .env.local

# Edit .env.local with your real credentials
# This file is automatically ignored by git
```

### Credential Storage:

- User credentials are stored in **Chrome's encrypted sync storage**
- Credentials are configurable via the extension's config page
- No credentials are hardcoded in source code
- Credentials sync across Chrome instances when signed in

### Files to Keep Private:

- `.env.local` - Your local development credentials
- `.env` - Any environment-specific credentials
- `.env.production` - Production credentials
- `*.pem` - Private keys for extension packaging
- `*.crx` - Packaged extension files

### Repository Safety Checklist:

✅ `.gitignore` includes all sensitive file patterns
✅ `.env.example` contains only placeholder values
✅ No credentials hardcoded in source files
✅ `dist/` folder excluded from git
✅ Private keys (\*.pem) excluded from git

### Reporting Security Issues:

If you discover a security vulnerability, please report it privately to the maintainers.
