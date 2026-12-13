// Installed by Vitest before the engine loads; each vi.mock wraps a product module and returns its
// actual result unchanged, so no product file is edited.
import { vi } from 'vitest';

import { diffRepairedContainers, staleRowsProbe } from './staleRowsProbe';

vi.mock(
  '../../../../settle/solve/utils/projection/repairProjection',
  async (importOriginal) => {
    const actual =
      await importOriginal<typeof import('../../../../settle/solve/utils/projection/repairProjection')>();
    const repairProjection: typeof actual.repairProjection = (state, previous, change) => {
      const repaired = actual.repairProjection(state, previous, change);
      staleRowsProbe.repairs.push({
        checkpoint: state.checkpoint !== undefined,
        ...diffRepairedContainers(previous, repaired),
      });
      return repaired;
    };
    return { ...actual, repairProjection };
  },
);

vi.mock(
  '../../../../settle/solve/utils/projection/candidate/children/readCheckpointContainer',
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import('../../../../settle/solve/utils/projection/candidate/children/readCheckpointContainer')
      >();
    const readCheckpointContainer: typeof actual.readCheckpointContainer = (...args) => {
      const served = actual.readCheckpointContainer(...args);
      if (served)
        staleRowsProbe.served.push({
          pointer: served.pointer,
          children: () => served.children.map((child) => `${child.pointer} ${child.isLive}`),
        });
      return served;
    };
    return { ...actual, readCheckpointContainer };
  },
);
