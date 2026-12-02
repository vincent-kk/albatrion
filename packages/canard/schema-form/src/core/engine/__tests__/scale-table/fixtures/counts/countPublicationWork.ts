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
