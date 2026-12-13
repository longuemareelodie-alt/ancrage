import { defineConfig } from 'vitest/config';
export default defineConfig({ test: { environment: 'node', include: ['.lovable/prepared/nana-lot02/tests/adapter.test.ts'], maxWorkers: 2 } });
