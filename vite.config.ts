import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { plaidDevApi } from './server/plaidDevApi';

export default defineConfig(({ mode }) => {
  // PLAID_* values stay on the dev server; only VITE_* variables ever reach the browser.
  const env = loadEnv(mode, '.', 'PLAID_');
  return {
    plugins: [react(), plaidDevApi(env)],
    server: { host: '127.0.0.1', port: 4173, strictPort: true },
  };
});
