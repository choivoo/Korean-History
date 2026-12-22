import { defineConfig, type Plugin } from 'vite';
/** VITE_WEB=1: 글꼴 파일을 묶지 않고 Google Fonts 에서 읽는 가벼운 묶음. 기본 묶음은 글꼴을 담아 오프라인에서도 돈다. */
const web = !!process.env.VITE_WEB;
const META = '흐름은 구석기부터 2026년까지 한국사를 실시간 3D로 재현한 다큐멘터리 플레이어입니다. 42개 시대 162개 장면을 자막과 내레이션으로 이어서 감상하고, 자유 관람으로 걸어 다니거나 역사 지도, 인물, 백과사전을 찾아볼 수 있습니다. 어두운 화면에 명조 제목을 씁니다.';
const fonts: Plugin = {
  name: 'fonts', enforce: 'pre',
  transform(code, id) { if (!id.includes('@fontsource') || !id.includes('.css')) return; return web ? '/* web */' : code.replace(/,\s*url\([^)]*\.woff\)\s*format\(['"]woff['"]\)/g, ''); },
  transformIndexHtml: html => web ? html.replace('</title>', `</title>\n<meta name="claude:search" content="${META}">\n<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@400..700&family=Noto+Serif+KR:wght@500;700;900&display=swap">`) : html,
};
export default defineConfig({
  base: './', plugins: [fonts],
  build: {
    target: 'es2022', chunkSizeWarningLimit: 1200, assetsInlineLimit: 0,
    rollupOptions: { ...(process.env.LAB ? { input: 'setlab.html' } : {}), output: { manualChunks(id: string) { if (id.includes('node_modules/three')) return 'three'; } } },
  },
});
