import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { createRequire } from 'node:module';
import path from 'node:path';

const require = createRequire(import.meta.url);
export default defineConfig({
  base: './',
  plugins: [react()],
  resolve: {
    alias: {
      '@english-dictionary': path.dirname(require.resolve('dictionary-en')),
    },
  },
});
