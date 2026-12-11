import { defineConfig } from 'vite';

export default defineConfig(({ command }) => ({
  base: './',
  server: { host: '0.0.0.0', port: 3000, strictPort: true, allowedHosts: true },
  define: command === 'build' ? { 'import.meta.env.DEV': false, 'import.meta.env.PROD': true } : undefined,
  build: {
    target: 'es2022',
    sourcemap: true,
    assetsInlineLimit: 4096,
    chunkSizeWarningLimit: 1200
  }
}));
