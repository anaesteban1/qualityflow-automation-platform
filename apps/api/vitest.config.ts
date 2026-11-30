import { defineConfig } from 'vitest/config';

export default defineConfig({ test: { include: ['src/**/*.unit.test.ts'], environment: 'node', coverage: { provider: 'v8', reporter: ['text', 'html', 'lcov'], include: ['src/domain.ts'], thresholds: { lines: 85, branches: 80 } } } });
