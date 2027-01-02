// Vitest loads this setup for every project before collecting each test file.
import { expect, vi } from 'vitest';

const testPath = expect.getState().testPath;
if (testPath && /\.(?:workload|scaling)\.test\.[cm]?[jt]sx?$/.test(testPath))
  vi.setConfig({ testTimeout: 120_000 });
