import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// One self-contained index.html: works as a web page and inside the Android WebView.
export default defineConfig({
  base: './',
  plugins: [viteSingleFile()],
  build: { target: 'es2019', assetsInlineLimit: 100000000, chunkSizeWarningLimit: 5000 },
});
