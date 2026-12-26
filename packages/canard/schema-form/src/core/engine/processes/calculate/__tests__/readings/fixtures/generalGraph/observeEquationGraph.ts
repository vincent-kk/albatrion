import { vi } from 'vitest';

import * as native from '../../../../processes/settle/wave/utils/settleWaves';
import { graphObservation } from './graphObservation';

const settleWaves = native.settleWaves;

vi.spyOn(native, 'settleWaves').mockImplementation((state) => {
  graphObservation.solves++;
  graphObservation.failure ??= new Error(
    'Settlement observation unavailable: v1 equation incidence and layout registration',
  );
  return settleWaves(state);
});
