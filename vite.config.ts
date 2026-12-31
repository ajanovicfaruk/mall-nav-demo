import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Relative base: the built site works at any address, including
// https://<user>.github.io/<repo>/ and if the repo is ever renamed.
export default defineConfig({
  base: './',
  plugins: [react()],
  build: { chunkSizeWarningLimit: 1200 },
});
