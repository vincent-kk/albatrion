import { vi } from 'vitest';

import * as native from '../../../../processes/settle/solve/utils/propagate';
import { graphObservation } from './graphObservation';

const propagate = native.propagate;

vi.spyOn(native, 'propagate').mockImplementation((state) => {
  graphObservation.solves++;
  graphObservation.failure ??= new Error(
    'Settlement observation unavailable: v1 equation incidence and layout registration',
  );
  return propagate(state);
});
