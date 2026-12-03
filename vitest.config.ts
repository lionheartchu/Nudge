// Unit tests (npm test): the money math and the Plaid data path, without a browser. Kept apart from
// vite.config.ts so tests never load the dev server's Plaid plugin or read .env.
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: { include: ['tests/**/*.test.ts'], environment: 'node' },
});
