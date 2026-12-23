import { vi } from 'vitest';

import * as native from '../../../../processes/settle/wave/utils/settleWaves';
import { scheduleObservation } from './scheduleObservation';

const settleWaves = native.settleWaves;
vi.spyOn(native, 'settleWaves').mockImplementation((state) => {
  scheduleObservation.solves++;
  return settleWaves(state);
});
