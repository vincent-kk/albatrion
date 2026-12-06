// Installed by Vitest in the scale-table test worker before the source fixture loads.
import { vi } from 'vitest';

import { measurement } from './counts';

vi.mock(
  '../../../../settle/utils/readings/indexLiveRecords',
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import('../../../../settle/utils/readings/indexLiveRecords')
      >();
    const indexLiveRecords: typeof actual.indexLiveRecords = (root) => {
      const index = actual.indexLiveRecords(root);
      // The walk owns unique paths and indexes every visited record.
      if (measurement.current)
        measurement.current.publicationIndexVisits += index.size;
      return index;
    };
    return { ...actual, indexLiveRecords };
  },
);

vi.mock(
  '../../../../settle/publish/utils/record/publishRecordField',
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import('../../../../settle/publish/utils/record/publishRecordField')
      >();
    const publishRecordField: typeof actual.publishRecordField = (...args) => {
      if (measurement.current) measurement.current.publicationFieldVisits++;
      return actual.publishRecordField(...args);
    };
    return { ...actual, publishRecordField };
  },
);

vi.mock(
  '../../../../settle/solve/utils/projection/candidate/rows/PublicationOrder',
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import('../../../../settle/solve/utils/projection/candidate/rows/PublicationOrder')
      >();
    // Orders are constructed inside the module, so the shared prototype is the only boundary.
    const prototype = actual.PublicationOrder.prototype;
    const position: unknown = Reflect.get(prototype, 'position');
    if (typeof position !== 'function')
      throw new Error('Missing PublicationOrder.position rank-walk probe');
    prototype.position = function (instance) {
      if (measurement.current) {
        measurement.current.orderRankWalks++;
        if (measurement.isRankingDraft) measurement.current.draftRankWalks++;
      }
      return Reflect.apply(position, this, [instance]);
    };
    return actual;
  },
);

vi.mock(
  '../../../../settle/solve/utils/projection/candidate/rows/PublicationDraft',
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import('../../../../settle/solve/utils/projection/candidate/rows/PublicationDraft')
      >();
    // The rank resolver is private, so the prototype member is the only boundary.
    const prototype = actual.PublicationDraft.prototype;
    const priorRank: unknown = Reflect.get(prototype, '__priorRank__');
    if (typeof priorRank !== 'function')
      throw new Error('Missing PublicationDraft.__priorRank__ rank-walk probe');
    Reflect.set(prototype, '__priorRank__', function (this: object, instance: unknown) {
      const outer = measurement.isRankingDraft;
      measurement.isRankingDraft = true;
      try {
        return Reflect.apply(priorRank, this, [instance]);
      } finally {
        measurement.isRankingDraft = outer;
      }
    });
    return actual;
  },
);
