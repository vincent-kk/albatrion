import { vi } from 'vitest';

import * as native from '../../../../processes/settle/solve/utils/propagate';
import { scheduleObservation } from './scheduleObservation';

const propagate = native.propagate;
vi.spyOn(native, 'propagate').mockImplementation((state) => {
  scheduleObservation.solves++;
  return propagate(state);
});
