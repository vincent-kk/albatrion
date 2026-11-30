// Runs only in the verify bundle because it asserts the shadow setup contract.
import { expect, it } from 'vitest';

import { engineModes } from '../../__tests__/fixtures/engineModes';

it('enables shadow verification through the package test setup', () => {
  expect(engineModes.isDeriveShadowEnabled).toBe(true);
});
