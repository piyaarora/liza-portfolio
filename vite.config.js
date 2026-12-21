import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { localBackend, netlifyFunctions, adminRoute } from './dev/server.mjs';

const isSet = v => Boolean(v) && !v.includes('YOUR_');

export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const url = env.SUPABASE_URL || env.VITE_SUPABASE_URL;
  const key = env.SUPABASE_ANON_KEY || env.VITE_SUPABASE_ANON_KEY;
  // Local mode exists only on the dev server, and only until Supabase keys are added.
  const localMode = command === 'serve' && mode !== 'production' && !(isSet(url) && isSet(key));

  return {
    plugins: [react(), adminRoute(), localMode ? localBackend() : netlifyFunctions({ url, key })],
    define: {
      __LOCAL_MODE__: JSON.stringify(localMode),
      __SUPABASE_URL__: JSON.stringify(isSet(env.VITE_SUPABASE_URL) ? env.VITE_SUPABASE_URL : ''),
      __SUPABASE_ANON_KEY__: JSON.stringify(isSet(env.VITE_SUPABASE_ANON_KEY) ? env.VITE_SUPABASE_ANON_KEY : '')
    },
    server: { watch: { ignored: ['**/.local-data/**', '**/.netlify/**'] } },
    build: { rollupOptions: { input: ['index.html', 'admin.html'] } }
  };
});
