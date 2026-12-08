// Installed by Vitest in the scale-table test worker before the source fixture loads.
import { vi } from 'vitest';

import { measurement } from './counts';
import { identityTerms, readIdentityCounts } from './identityTerms';

/**
 * Run a call inside one probe frame.
 * @param isBranch - Whether the call is a checkpoint branch's readField
 * @param call - The original call
 * @returns Its result.
 */
function inFrame(isBranch: boolean, call: () => unknown): unknown {
  identityTerms.frames.push({ isBranch, hasReadScalar: false });
  try {
    return call();
  } finally {
    identityTerms.frames.pop();
  }
}

vi.mock(
  '../../../../settle/solve/utils/projection/candidate/children/CheckpointContribution',
  async (importOriginal) => {
    const actual = await importOriginal<Record<string, unknown>>();
    const original = actual.CheckpointContribution;
    if (typeof original !== 'function') throw new Error('Missing CheckpointContribution probe');
    // readCheckpointBranch hands its readField closure to each contribution (argument 7), which calls it later.
    const CheckpointContribution = new Proxy(original, {
      construct(target, args, newTarget) {
        const readField: unknown = args[7];
        if (typeof readField !== 'function') throw new Error('Missing CheckpointContribution readField argument');
        args[7] = (...fieldArgs: unknown[]) => inFrame(true, () => Reflect.apply(readField, undefined, fieldArgs));
        return Reflect.construct(target, args, newTarget);
      },
    });
    return { ...actual, CheckpointContribution };
  },
);

vi.mock(
  '../../../../settle/solve/utils/projection/candidate/readings/readCheckpointScalar',
  async (importOriginal) => {
    const actual = await importOriginal<Record<string, unknown>>();
    const original = actual.readCheckpointScalar;
    if (typeof original !== 'function') throw new Error('Missing readCheckpointScalar probe');
    const readCheckpointScalar = (...args: unknown[]) => {
      const top = identityTerms.frames.at(-1);
      if (top?.isBranch) top.hasReadScalar = true;
      return inFrame(false, () => Reflect.apply(original, undefined, args));
    };
    return { ...actual, readCheckpointScalar };
  },
);

vi.mock(
  '../../../../settle/solve/utils/projection/utils/projectChild',
  async (importOriginal) => {
    const actual = await importOriginal<Record<string, unknown>>();
    const original = actual.projectChild;
    if (typeof original !== 'function') throw new Error('Missing projectChild probe');
    // A branch's readField projects a child directly either for the current rank (before any scalar read) or
    // as the fallback after a scalar read found nothing; only the first is a reprojection.
    const projectChild = (...args: unknown[]) => {
      const top = identityTerms.frames.at(-1);
      const counts = readIdentityCounts(!!measurement.current);
      if (counts && top?.isBranch && !top.hasReadScalar) counts.checkpointBranchReprojections++;
      return inFrame(false, () => Reflect.apply(original, undefined, args));
    };
    return { ...actual, projectChild };
  },
);

vi.mock(
  '../../../../settle/solve/utils/view/utils/readBorrowedPublishedField',
  async (importOriginal) => {
    const actual = await importOriginal<Record<string, unknown>>();
    const original = actual.readBorrowedPublishedField;
    if (typeof original !== 'function') throw new Error('Missing readBorrowedPublishedField probe');
    const readBorrowedPublishedField = (...args: unknown[]) => {
      const reading: unknown = Reflect.apply(original, undefined, args);
      const counts = readIdentityCounts(!!measurement.current);
      if (counts && reading !== args[0]) counts.borrowedFactRebuilds++;
      return reading;
    };
    return { ...actual, readBorrowedPublishedField };
  },
);

vi.mock(
  '../../../../settle/solve/utils/projection/compoundValue/utils/sameCompoundValuePages',
  async (importOriginal) => {
    const actual = await importOriginal<Record<string, unknown>>();
    const original = actual.sameCompoundValuePages;
    if (typeof original !== 'function') throw new Error('Missing sameCompoundValuePages probe');
    const sameCompoundValuePages = (...args: unknown[]) => {
      const same: unknown = Reflect.apply(original, undefined, args);
      const counts = readIdentityCounts(!!measurement.current);
      if (counts && same === false) counts.compoundPageMisses++;
      return same;
    };
    return { ...actual, sameCompoundValuePages };
  },
);

vi.mock(
  '../../../../settle/solve/utils/identity/sameIdentityContainer',
  async (importOriginal) => {
    const actual = await importOriginal<Record<string, unknown>>();
    const original = actual.sameIdentityContainer;
    if (typeof original !== 'function') throw new Error('Missing sameIdentityContainer probe');
    // The elements the fallback reads: up to the first difference, once the same-object and length tests pass.
    const sameIdentityContainer = (...args: unknown[]) => {
      const [before, after] = args;
      const counts = readIdentityCounts(!!measurement.current);
      if (counts && before !== after && Array.isArray(before) && Array.isArray(after) && before.length === after.length) {
        let index = 0;
        while (index < before.length && before[index] === after[index]) index++;
        counts.containerElementsCompared += Math.min(index + 1, before.length);
      }
      return Reflect.apply(original, undefined, args);
    };
    return { ...actual, sameIdentityContainer };
  },
);

vi.mock(
  '../../../../settle/solve/utils/identity/sameCheckpointChildRange',
  async (importOriginal) => {
    const actual = await importOriginal<Record<string, unknown>>();
    const original = actual.sameCheckpointChildRange;
    if (typeof original !== 'function') throw new Error('Missing sameCheckpointChildRange probe');
    const size = (members: unknown) => members instanceof Set ? members.size : Array.isArray(members) ? members.length : 0;
    const sameCheckpointChildRange = (before: unknown, after: unknown) => {
      const counts = readIdentityCounts(!!measurement.current);
      const left: unknown = typeof before === 'object' && before ? Reflect.get(before, 'branch') : undefined;
      const right: unknown = typeof after === 'object' && after ? Reflect.get(after, 'branch') : undefined;
      if (counts && left && right && left !== right && typeof right === 'object') {
        const layouts: unknown = Reflect.get(right, 'layouts');
        counts.rangeContentElementsCompared += (Array.isArray(layouts) ? layouts : [])
          .reduce<number>((sum, layout: unknown) => sum + size(Reflect.get(Object(layout), 'declarations')), 0) +
          size(Reflect.get(right, 'ancestors')) + size(Reflect.get(right, 'replayChildren')) +
          size(Reflect.get(right, 'requiredNames'));
      }
      return Reflect.apply(original, undefined, [before, after]);
    };
    return { ...actual, sameCheckpointChildRange };
  },
);
