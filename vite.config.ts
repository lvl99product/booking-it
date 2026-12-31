import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

function robotsMetaPlugin(appEnv: string): Plugin {
  return {
    name: 'no-folded-corners-robots-meta',
    transformIndexHtml(html) {
      if (appEnv === 'production') return html;
      return html.replace(
        '<meta name="viewport"',
        '<meta name="robots" content="noindex, nofollow" />\n    <meta name="viewport"'
      );
    },
  };
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const appEnv = (env.VITE_APP_ENV || 'development').toLowerCase();
  const base = env.VITE_BASE_PATH || './';

  return {
    base,
    plugins: [react(), robotsMetaPlugin(appEnv)],
  };
});
