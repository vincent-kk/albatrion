import { afterEach, expect, it, vi } from 'vitest';

import { engineModes } from '../../__tests__/fixtures/engineModes';

/** Restore the package setup's switch after each consumer-mode counterexample. */
const setupEnabled = engineModes.isDeriveShadowEnabled;

afterEach(() => {
  engineModes.setMode('isDeriveShadowEnabled', setupEnabled);
  vi.unstubAllEnvs();
});

it('defaults to off in a fresh module without package test setup', async () => {
  vi.resetModules();
  const fresh = await import('../../__tests__/fixtures/engineModes');
  expect(fresh.engineModes.isDeriveShadowEnabled).toBe(false);
});
