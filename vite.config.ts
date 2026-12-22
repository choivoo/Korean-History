import { defineConfig } from 'vite';
export default defineConfig({
  base: './',
  build: {
    target: 'es2022', chunkSizeWarningLimit: 1200, assetsInlineLimit: 0,
    rollupOptions: { ...(process.env.LAB ? { input: 'setlab.html' } : {}), output: { manualChunks(id: string) { if (id.includes('node_modules/three')) return 'three'; } } },
  },
});
