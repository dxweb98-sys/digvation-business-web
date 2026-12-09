import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

const entry = process.env.BOARD_ENTRY ?? 'backoffice';

export default defineConfig({
  root: 'src',
  plugins: [react(), tailwindcss(), viteSingleFile()],
  build: {
    outDir: `../dist/${entry}`,
    emptyOutDir: true,
    rollupOptions: { input: `src/${entry}.html` },
  },
});
