// Loaded by Vitest setupFiles for verify-unit and verify-render; each file owns its shadow checks.
import { afterAll } from 'vitest';

import { engineModes } from '../../__tests__/fixtures/engineModes';

const previousModes = {
  gateSelection: engineModes.gateSelection,
  gateWheel: engineModes.gateWheel,
  isDeriveShadowEnabled: engineModes.isDeriveShadowEnabled,
};
engineModes.setMode('isDeriveShadowEnabled', true);
engineModes.setMode('gateWheel', 'shadow');
engineModes.setMode('gateSelection', 'verify');

afterAll(() => {
  engineModes.setMode('gateSelection', previousModes.gateSelection);
  engineModes.setMode('gateWheel', previousModes.gateWheel);
  engineModes.setMode(
    'isDeriveShadowEnabled',
    previousModes.isDeriveShadowEnabled,
  );
});
