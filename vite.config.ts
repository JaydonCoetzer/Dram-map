import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';
import { pages } from './scripts/pages';

export default defineConfig({
  plugins: [react(), tailwindcss(), pages()],
  // Keep pictures as files, so pages only fetch the ones they show.
  build: { assetsInlineLimit: 0 },
  test: { include: ['src/**/*.test.ts'] },
});
