import { defineConfig } from 'vitest/config';
import { join } from 'path';

try {
  // Load parent .env file
  process.loadEnvFile(join(__dirname, '../.env'));
} catch (e) {
  console.warn('Could not load .env file:', e);
}

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      exclude: ['src/index.ts', 'src/db/**'],
    },
  },
});

