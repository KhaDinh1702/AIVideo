import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    host: '127.0.0.1',
    port: 5174,
    strictPort: true,
    proxy: {
      '/api': { target: 'http://127.0.0.1:4000', changeOrigin: true },
      '/out': { target: 'http://127.0.0.1:4000', changeOrigin: true },
      '/audio': { target: 'http://127.0.0.1:4000', changeOrigin: true },
      '/assets': { target: 'http://127.0.0.1:4000', changeOrigin: true },
      '/fonts': { target: 'http://127.0.0.1:4000', changeOrigin: true },
      '/engine': { target: 'http://127.0.0.1:4000', changeOrigin: true },
    },
  },
  test: {
    environment: 'node',
  },
});
