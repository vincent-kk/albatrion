// Installed by Vitest in the scale-table test worker before the source fixture loads.
import { vi } from 'vitest';

import { measurement } from './counts';
import { orderTerms } from './orderTerms';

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
        if (orderTerms.current && orderTerms.isReadingView) orderTerms.current.viewRankWalks++;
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
    // A same-order Solve returns the predecessor's order object itself.
    const prototype = Reflect.get(actual.PublicationDraft as object, 'prototype') as object;
    const finish = Reflect.get(prototype, 'finish');
    if (typeof finish !== 'function') throw new Error('Missing PublicationDraft.finish probe');
    Reflect.set(prototype, 'finish', function (this: object, ...args: unknown[]) {
      const previous: unknown = Reflect.get(this, '__previous__');
      if (previous === undefined) throw new Error('Missing PublicationDraft.__previous__ probe');
      const result: unknown = Reflect.apply(finish, this, args);
      if (measurement.current && orderTerms.current) {
        orderTerms.current.orderFinishes++;
        if (typeof result === 'object' && result && Reflect.get(result, 'order') === previous)
          orderTerms.current.sameOrderFinishes++;
      }
      return result;
    });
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
    for (const member of ['__idsOf__', '__sealFromSequence__', '__orderKey__', '__overwriteSealed__'])
      wrapMember(actual, 'PreorderContributors', member, (call) => withOrderTermFlag('isReadingDirectory', call));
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

/**
 * Run a call with one order-term flag raised.
 * @param flag - Flag naming the enclosing reader
 * @param call - The original call
 * @returns Its result.
 */
function withOrderTermFlag(flag: 'isReadingView' | 'isWritingDirectory' | 'isReadingDirectory' | 'isTraversingRadix', call: () => unknown): unknown {
  const outer = orderTerms[flag];
  orderTerms[flag] = true;
  try {
    return call();
  } finally {
    orderTerms[flag] = outer;
  }
}

vi.mock(
  '../../../../settle/solve/utils/view/CheckpointReadings',
  async (importOriginal) => {
    const actual = await importOriginal<Record<string, unknown>>();
    // Every observation of a lifetime, keyed or ordered, passes through the private reader.
    wrapMember(actual, 'CheckpointReadings', '__readAt__', (call) => withOrderTermFlag('isReadingView', call));
    return actual;
  },
);

vi.mock(
  '../../../../settle/solve/utils/projection/candidate/rows/CheckpointRadix',
  async (importOriginal) => {
    const actual = await importOriginal<Record<string, unknown>>();
    const prototype = Reflect.get(actual.CheckpointRadix as object, 'prototype') as object;
    const get = Reflect.get(prototype, 'get');
    if (typeof get !== 'function') throw new Error('Missing CheckpointRadix.get probe');
    Reflect.set(prototype, 'get', function (this: object, ...args: unknown[]) {
      const terms = measurement.current && orderTerms.isReadingDirectory && orderTerms.current;
      if (!terms) return Reflect.apply(get, this, args);
      terms.directoryLookups++;
      // The radix leaf is the final hop. rightBit counts each branch along the actual lookup.
      if (Reflect.get(this, '__root__')) terms.directoryReadHops++;
      return withOrderTermFlag('isTraversingRadix', () => Reflect.apply(get, this, args));
    });
    const write = Reflect.get(prototype, 'with');
    if (typeof write !== 'function') throw new Error('Missing CheckpointRadix.with probe');
    Reflect.set(prototype, 'with', function (this: object, ...args: unknown[]) {
      const result: unknown = withOrderTermFlag('isWritingDirectory', () => Reflect.apply(write, this, args));
      // A changed directory holding a value allocates the leaf for it.
      if (measurement.current && orderTerms.current && measurement.isBuildingSequence && result !== this && args[1] !== undefined)
        orderTerms.current.directoryNodeCopies++;
      return result;
    });
    return actual;
  },
);

vi.mock(
  '../../../../settle/solve/utils/projection/candidate/rows/utils/radix/branch',
  async (importOriginal) => {
    const actual = await importOriginal<Record<string, unknown>>();
    const branch = actual.branch;
    if (typeof branch !== 'function') throw new Error('Missing radix branch probe');
    return {
      ...actual,
      branch: (...args: unknown[]) => {
        if (measurement.current && orderTerms.current && measurement.isBuildingSequence && orderTerms.isWritingDirectory)
          orderTerms.current.directoryNodeCopies++;
        return Reflect.apply(branch, undefined, args);
      },
    };
  },
);


vi.mock(
  '../../../../settle/solve/utils/projection/candidate/rows/utils/radix/rightBit',
  async (importOriginal) => {
    const actual = await importOriginal<Record<string, unknown>>();
    const rightBit = actual.rightBit;
    if (typeof rightBit !== 'function') throw new Error('Missing radix rightBit probe');
    return {
      ...actual,
      rightBit: (...args: unknown[]) => {
        if (measurement.current && orderTerms.current && orderTerms.isTraversingRadix)
          orderTerms.current.directoryReadHops++;
        return Reflect.apply(rightBit, undefined, args);
      },
    };
  },
);
