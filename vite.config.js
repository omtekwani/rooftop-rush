import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    // three.js alone is ~600 kB minified (≈150 kB gzipped), which is expected for a 3D game.
    chunkSizeWarningLimit: 900,
  },
});
