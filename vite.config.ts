import { copyFileSync, existsSync, mkdirSync, readdirSync, renameSync } from 'node:fs';
import { resolve } from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [
    react(),
    {
      name: 'chrome-extension-build',
      closeBundle() {
        const distRoot = resolve(__dirname, 'dist');

        // Move HTML files from dist/src/ to dist/
        const srcDir = resolve(distRoot, 'src');
        if (existsSync(srcDir)) {
          // Move popup.html
          const popupSrc = resolve(srcDir, 'popup', 'popup.html');
          const popupDest = resolve(distRoot, 'popup.html');
          if (existsSync(popupSrc)) {
            renameSync(popupSrc, popupDest);
            console.log('✅ Moved popup.html to root');
          }

          // Move config.html
          const configSrc = resolve(srcDir, 'config', 'config.html');
          const configDest = resolve(distRoot, 'config.html');
          if (existsSync(configSrc)) {
            renameSync(configSrc, configDest);
            console.log('✅ Moved config.html to root');
          }

          // Remove empty src directory structure
          try {
            const { rmSync } = require('node:fs');
            rmSync(srcDir, { recursive: true, force: true });
            console.log('✅ Cleaned up build artifacts');
          } catch (_e) {
            // Ignore cleanup errors
          }
        }

        // Copy manifest.json
        copyFileSync(
          resolve(__dirname, 'public/manifest.json'),
          resolve(distRoot, 'manifest.json')
        );
        console.log('✅ Copied manifest.json');

        // Copy icons
        const iconsDir = resolve(distRoot, 'icons');
        if (!existsSync(iconsDir)) {
          mkdirSync(iconsDir, { recursive: true });
        }

        const publicIconsDir = resolve(__dirname, 'public/icons');
        if (existsSync(publicIconsDir)) {
          const iconFiles = readdirSync(publicIconsDir).filter((f) => f.endsWith('.png'));
          iconFiles.forEach((icon) => {
            copyFileSync(resolve(publicIconsDir, icon), resolve(iconsDir, icon));
          });
          if (iconFiles.length > 0) {
            console.log(`✅ Copied ${iconFiles.length} icon(s)`);
          }
        }

        console.log('🎉 Build complete! Extension ready in dist/');
      },
    },
  ],
  resolve: {
    alias: {
      '@': resolve(__dirname, './src'),
    },
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    rollupOptions: {
      input: {
        popup: resolve(__dirname, 'src/popup/popup.html'),
        config: resolve(__dirname, 'src/config/config.html'),
        background: resolve(__dirname, 'src/background/background.ts'),
      },
      output: {
        entryFileNames: (chunkInfo) => {
          return chunkInfo.name === 'background' ? '[name].js' : 'assets/[name]-[hash].js';
        },
        chunkFileNames: 'assets/[name]-[hash].js',
        assetFileNames: 'assets/[name]-[hash][extname]',
      },
    },
    minify: 'terser',
    sourcemap: false,
    target: 'esnext',
  },
});
