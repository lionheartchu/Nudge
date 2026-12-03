import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { plaidApi } from './server/plaid-api.js';

export default defineConfig({
  plugins: [react(), plaidApi()],
  server: { host: '127.0.0.1', port: 4173, strictPort: true },
});
