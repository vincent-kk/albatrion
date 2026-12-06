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

/**
 * Wrap one prototype member of a class exported by a mocked module. The modules are typed only as
 * records: a type import of a module internal would itself be an import-model edge.
 * @param actual - The original module
 * @param className - Exported class owning the member
 * @param member - Member name, which must exist or the probe has lost its anchor
 * @param invoke - Runs the original call, counting around it
 * @returns Nothing. The prototype is patched for every instance, including ones built inside the module.
 * @throws Error when the class or member is missing.
 */
function wrapMember(
  actual: Record<string, unknown>, className: string, member: string, invoke: (call: () => unknown) => unknown,
): void {
  const owner = actual[className];
  const prototype: unknown = typeof owner === 'function' ? Reflect.get(owner, 'prototype') : undefined;
  const original: unknown = typeof prototype === 'object' && prototype ? Reflect.get(prototype, member) : undefined;
  if (typeof prototype !== 'object' || !prototype || typeof original !== 'function')
    throw new Error(`Missing ${className}.${member} probe`);
  Reflect.set(prototype, member, function (this: object, ...args: unknown[]) {
    return invoke(() => Reflect.apply(original, this, args));
  });
}

/**
 * Run a call with one measurement flag raised.
 * @param flag - Flag naming the enclosing producer
 * @param call - The original call
 * @returns Its result.
 */
function withFlag(flag: 'isRankingDraft' | 'isForwardingContributors' | 'isBuildingSequence', call: () => unknown): unknown {
  const outer = measurement[flag];
  measurement[flag] = true;
  try {
    return call();
  } finally {
    measurement[flag] = outer;
  }
}

vi.mock(
  '../../../../settle/solve/utils/projection/candidate/rows/PublicationOrder',
  async (importOriginal) => {
    const actual = await importOriginal<Record<string, unknown>>();
    // Orders are constructed inside the module, so the shared prototype is the only boundary.
    wrapMember(actual, 'PublicationOrder', 'position', (call) => {
      if (measurement.current) {
        measurement.current.orderRankWalks++;
        if (measurement.isRankingDraft) measurement.current.draftRankWalks++;
      }
      return call();
    });
    return actual;
  },
);

vi.mock(
  '../../../../settle/solve/utils/projection/candidate/rows/PublicationDraft',
  async (importOriginal) => {
    const actual = await importOriginal<Record<string, unknown>>();
    // The rank resolver is private, so the prototype member is the only boundary.
    wrapMember(actual, 'PublicationDraft', '__priorRank__', (call) => withFlag('isRankingDraft', call));
    return actual;
  },
);

vi.mock(
  '../../../../settle/solve/utils/projection/candidate/rows/PreorderContributors',
  async (importOriginal) => {
    const actual = await importOriginal<Record<string, unknown>>();
    // A forwarded interval is spliced; a handle placed one at a time is a write of one occurrence.
    wrapMember(actual, 'PreorderContributors', 'advanceFrom', (call) => withFlag('isForwardingContributors', call));
    for (const member of ['advanceFrom', '__flush__', 'finish', 'withdraw', '__dropLast__', '__overwriteSealed__'])
      wrapMember(actual, 'PreorderContributors', member, (call) => withFlag('isBuildingSequence', call));
    wrapMember(actual, 'PreorderContributors', '__position__', (call) => {
      if (measurement.current) measurement.current.contributorPositionReads++;
      return call();
    });
    // The dropped handles are the predecessor handles a seal reads because this version does not keep them.
    wrapMember(actual, 'PreorderContributors', '__clear__', (call) => {
      const dropped = call();
      if (measurement.current && Array.isArray(dropped)) measurement.current.droppedHandleReads += dropped.length;
      return dropped;
    });
    wrapMember(actual, 'PreorderContributors', '__place__', (call) => {
      if (measurement.current && measurement.isForwardingContributors)
        measurement.current.shiftedOccurrenceWrites++;
      return call();
    });
    return actual;
  },
);

vi.mock(
  '../../../../settle/solve/utils/projection/candidate/rows/utils/publication/createPublicationBranch',
  async (importOriginal) => {
    const actual = await importOriginal<Record<string, unknown>>();
    const create = actual.createPublicationBranch;
    if (typeof create !== 'function') throw new Error('Missing createPublicationBranch probe');
    return {
      ...actual,
      createPublicationBranch: (...args: unknown[]) => {
        if (measurement.current && measurement.isBuildingSequence) measurement.current.sequenceNodeBuilds++;
        return Reflect.apply(create, undefined, args);
      },
    };
  },
);
