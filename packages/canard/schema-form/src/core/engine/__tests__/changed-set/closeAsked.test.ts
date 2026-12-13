// Slice 6 S3 counts of the driver and the asked close (design-s3-kept-and-close-2.md section 4): per
// scale scenario at 64, 256 and 1,024, the measured operation only, after its preparation. Each
// count wraps a product module or method and returns its result unchanged; a walk or close that no
// longer goes through the wrapped unit fails its pin instead of reading 0 unseen.
// - closeAsked: lifetimes the close asked (`collectAsked`'s result).
// - closeProbes, closeComparisons: searches of the opened live order (`locateLiveRank` outside a
//   sibling skip) and the rank comparisons of every search, sibling skips (`skipLiveSubtree`) included.
// - closeScanned, liveOrderWrites: positions of the opened order the order's close reads (its
//   search's probes included) and positions it writes (`closeLiveOrder`).
// - routeLookups: child lookups of the walk's routing (`selectProjectedChildren` inside
//   `selectReachedChildren`).
// - journalIndexNodes: nodes of the journal index (`indexJournal`).
// - outputChildrenRead, walkChildrenRead, closeChildrenRead: projected children read from
//   contribution lists (`BranchContributions` or `PageContributions` `fields()`) while the root's
//   output is assembled (the view reads it first; the wrapper reads it before the walk so that the
//   assembly is counted apart), while the walk runs, and while the close runs; the close reads no
//   tree, so the last is 0.
// - publications, loadEntries: first publications the order's close places (entering or moved
//   lifetimes) and load-list entries the reached occurrences write; both are kept as columns of
//   values in rank order, so neither creates an object per occurrence.
// - routeIndexes, indexObjectRoutes: object route indexes built by the walk's routing (none: a
//   lookup reads the routes a page-backed object already has) and in the whole operation.
// - rankReversals: reached occurrences the close searches below (a held close, a live lifetime of the
//   opened directory, every public child reached) whose opened rank lies before the previous such
//   occurrence's. The close's search starts where the previous one ended because the walk reaches in
//   rank order; this count, 0 on every scale row and scene family here, is what holds that premise.
import { describe, expect, it, vi } from 'vitest';

import { CheckpointRows } from '../../settle/solve/utils/projection/candidate/rows/CheckpointRows';
import { readPublicChildCount } from '../../settle/solve/utils/projection/utils/readPublicChildCount';
import { BranchContributions } from '../../settle/solve/utils/projection/recipes/BranchContributions';
import { PageContributions } from '../../settle/solve/utils/projection/recipes/PageContributions';
import { createFailureScenes } from './fixtures/claims/createFailureScenes';
import { createNotLiveScenes } from './fixtures/claims/createNotLiveScenes';
import { createPresenceScenes } from './fixtures/claims/createPresenceScenes';
import { createProverScenes } from './fixtures/claims/createProverScenes';
import { createRuleReadingScenes } from './fixtures/claims/createRuleReadingScenes';
import { createCorpus } from './fixtures/corpus/createCorpus';
import { runScene } from './fixtures/corpus/runScene';
import type { CorpusScene } from './fixtures/corpus/types';
import { createFindingScenes } from './fixtures/fullWalk/createFindingScenes';
import { createOtherFamilyScenes } from './fixtures/fullWalk/createOtherFamilyScenes';
import { createViewScenes } from './fixtures/fullWalk/createViewScenes';

/** The counts of one measured operation. */
interface CloseCounts {
  solves: number;
  closeAsked: number;
  closeProbes: number;
  closeComparisons: number;
  closeScanned: number;
  liveOrderWrites: number;
  routeLookups: number;
  journalIndexNodes: number;
  outputChildrenRead: number;
  walkChildrenRead: number;
  closeChildrenRead: number;
  publications: number;
  loadEntries: number;
  routeIndexes: number;
  indexObjectRoutes: number;
  rankReversals: number;
}

/** The running measurement, where the view is (in its walk, in its close, or done), and whether it routes. */
interface CloseProbe {
  counts: CloseCounts | undefined;
  phase: 'none' | 'count' | 'output' | 'walk' | 'close' | 'after';
  /** When set, the root's child count is read before its output, and the child lists it reads. */
  countFirst: { count: number; childrenRead: number } | undefined;
  isRouting: boolean;
  /** Whether a search runs as a sibling skip, counted in comparisons but not as a probe. */
  isSkipping: boolean;
  /** Rank reversals outside a measured operation, each named by where it happened. */
  reversals: string[] | undefined;
  /** Names the running scene step for `reversals`. */
  where: string;
  /** Consecutive searched occurrences compared outside a measured operation, so that a count that never runs is seen. */
  pairs: number;
}

const probe = vi.hoisted((): CloseProbe => ({
  counts: undefined,
  countFirst: undefined,
  phase: 'none',
  isRouting: false,
  isSkipping: false,
  reversals: undefined,
  where: '',
  pairs: 0,
}));

/**
 * Order two ranks in preorder, written here so that the judge shares no code with the close.
 * @param left - First rank
 * @param right - Second rank
 * @returns A negative number when `left` comes first, 0 when equal, else a positive number
 */
function compareRanks(left: readonly number[], right: readonly number[]): number {
  const length = Math.min(left.length, right.length);
  for (let index = 0; index < length; index++)
    if (left[index] !== right[index]) return left[index] - right[index];
  return left.length - right.length;
}

/**
 * Count the reached occurrences the close searches below whose opened rank comes before the
 * previous one's, and name each in `reversals` when no measured operation runs.
 * @param close - The close's input, read after the close ran
 */
function countRankReversals(close: {
  readonly held: unknown;
  readonly opened: { readonly live: { read(instance: number): unknown } } | undefined;
  readonly reached: readonly { readonly instance: number | undefined; readonly hasUnrouted: boolean }[];
  readRank(instance: number): readonly number[];
}): void {
  if (!close.held) return;
  let previous: readonly number[] | undefined;
  for (const { instance, hasUnrouted } of close.reached) {
    if (instance === undefined || hasUnrouted || close.opened?.live.read(instance) === undefined) continue;
    const rank = close.readRank(instance);
    if (previous && probe.reversals) probe.pairs++;
    if (previous && compareRanks(rank, previous) < 0) {
      if (probe.counts) probe.counts.rankReversals++;
      probe.reversals?.push(`${probe.where} #${instance} [${rank.join(',')}] after [${previous.join(',')}]`);
    }
    previous = rank;
  }
}

vi.mock('../../settle/solve/utils/view/collectSolvedView', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../settle/solve/utils/view/collectSolvedView')>();
  const collectSolvedView: typeof actual.collectSolvedView = (...args) => {
    if (probe.counts) probe.counts.solves++;
    if (probe.countFirst) {
      probe.phase = 'count';
      probe.countFirst.count = readPublicChildCount(args[1].root);
    }
    probe.phase = 'output';
    void args[1].root.output;
    probe.phase = 'walk';
    try {
      return actual.collectSolvedView(...args);
    } finally {
      probe.phase = 'none';
    }
  };
  return { ...actual, collectSolvedView };
});

vi.mock('../../settle/solve/utils/view/selectReachedChildren', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../settle/solve/utils/view/selectReachedChildren')>();
  const selectReachedChildren: typeof actual.selectReachedChildren = (...args) => {
    probe.isRouting = true;
    try {
      return actual.selectReachedChildren(...args);
    } finally {
      probe.isRouting = false;
    }
  };
  return { ...actual, selectReachedChildren };
});

vi.mock('../../settle/solve/utils/projection/utils/selectProjectedChildren', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../settle/solve/utils/projection/utils/selectProjectedChildren')>();
  const selectProjectedChildren: typeof actual.selectProjectedChildren = (...args) => {
    if (probe.counts && probe.isRouting) probe.counts.routeLookups++;
    return actual.selectProjectedChildren(...args);
  };
  return { ...actual, selectProjectedChildren };
});

vi.mock('../../settle/solve/utils/view/indexJournal', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../settle/solve/utils/view/indexJournal')>();
  const indexJournal: typeof actual.indexJournal = (...args) => {
    const root = actual.indexJournal(...args);
    if (probe.counts) {
      const stack = [root];
      for (let node = stack.pop(); node; node = stack.pop()) {
        probe.counts.journalIndexNodes++;
        stack.push(...node.children.values());
      }
    }
    return root;
  };
  return { ...actual, indexJournal };
});

vi.mock('../../settle/solve/utils/projection/candidate/rows/collectAsked', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../settle/solve/utils/projection/candidate/rows/collectAsked')>();
  const collectAsked: typeof actual.collectAsked = (...args) => {
    const asked = actual.collectAsked(...args);
    if (probe.counts) probe.counts.closeAsked += asked.size;
    if (probe.counts || probe.reversals) countRankReversals(args[0]);
    return asked;
  };
  return { ...actual, collectAsked };
});

vi.mock('../../settle/solve/utils/projection/candidate/rows/locateLiveRank', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../settle/solve/utils/projection/candidate/rows/locateLiveRank')>();
  const locateLiveRank: typeof actual.locateLiveRank = (from, count, isBefore) => {
    const counts = probe.counts;
    if (counts && !probe.isSkipping) counts.closeProbes++;
    return actual.locateLiveRank(from, count, (ordinal) => {
      if (counts) counts.closeComparisons++;
      return isBefore(ordinal);
    });
  };
  return { ...actual, locateLiveRank };
});

vi.mock('../../settle/solve/utils/projection/candidate/rows/skipLiveSubtree', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../settle/solve/utils/projection/candidate/rows/skipLiveSubtree')>();
  const skipLiveSubtree: typeof actual.skipLiveSubtree = (...args) => {
    probe.isSkipping = true;
    try {
      return actual.skipLiveSubtree(...args);
    } finally {
      probe.isSkipping = false;
    }
  };
  return { ...actual, skipLiveSubtree };
});

vi.mock('../../settle/solve/utils/projection/candidate/rows/closeLiveOrder', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../settle/solve/utils/projection/candidate/rows/closeLiveOrder')>();
  const closeLiveOrder: typeof actual.closeLiveOrder = (opened, order, ...rest) => {
    const counts = probe.counts;
    if (!counts) return actual.closeLiveOrder(opened, order, ...rest);
    counts.publications += rest[0].instances.length;
    const countedOpened = opened && {
      ...opened,
      order: new Proxy(opened.order, {
        get(target, property) {
          if (property !== 'read') return Reflect.get(target, property, target);
          return (ordinal: number) => {
            counts.closeScanned++;
            return target.read(ordinal);
          };
        },
      }),
    };
    const countedOrder = {
      read: (ordinal: number) => order.read(ordinal),
      write: (...write: Parameters<typeof order.write>) => {
        counts.liveOrderWrites++;
        return order.write(...write);
      },
    };
    return actual.closeLiveOrder(countedOpened, countedOrder, ...rest);
  };
  return { ...actual, closeLiveOrder };
});

vi.mock('../../settle/solve/utils/view/mergeLoadTypes', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../settle/solve/utils/view/mergeLoadTypes')>();
  const mergeLoadTypes: typeof actual.mergeLoadTypes = (entries, ...rest) => {
    if (probe.counts) probe.counts.loadEntries += entries.pointers.length;
    return actual.mergeLoadTypes(entries, ...rest);
  };
  return { ...actual, mergeLoadTypes };
});

vi.mock('../../settle/solve/utils/projection/assembleFieldProjection/objectRoutes', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../settle/solve/utils/projection/assembleFieldProjection/objectRoutes')>();
  const indexObjectRoutes: typeof actual.indexObjectRoutes = (...args) => {
    if (probe.counts) probe.counts.indexObjectRoutes++;
    if (probe.counts && probe.isRouting) probe.counts.routeIndexes++;
    return actual.indexObjectRoutes(...args);
  };
  return { ...actual, indexObjectRoutes };
});

const finishCoordinates = CheckpointRows.prototype.finishCoordinates;
CheckpointRows.prototype.finishCoordinates = function (publishesReadings = true) {
  if (probe.phase !== 'walk') return finishCoordinates.call(this, publishesReadings);
  probe.phase = 'close';
  try {
    return finishCoordinates.call(this, publishesReadings);
  } finally {
    probe.phase = 'after';
  }
};

for (const contributions of [BranchContributions.prototype, PageContributions.prototype]) {
  const fields = contributions.fields;
  contributions.fields = function* (...args: Parameters<typeof fields>) {
    for (const field of fields.apply(this, args)) {
      if (probe.countFirst && probe.phase === 'count') probe.countFirst.childrenRead++;
      const counts = probe.counts;
      if (counts && probe.phase === 'output') counts.outputChildrenRead++;
      if (counts && probe.phase === 'walk') counts.walkChildrenRead++;
      if (counts && probe.phase === 'close') counts.closeChildrenRead++;
      yield field;
    }
  };
}

describe('rankReversals: the walk reaches the occurrences the close searches below in rank order', () => {
  const families: Readonly<Record<string, () => readonly CorpusScene[]>> = {
    K: createCorpus,
    view: createViewScenes,
    otherFamily: () => createOtherFamilyScenes([]),
    finding: () => Object.values(createFindingScenes()),
    prover: () => Object.values(createProverScenes()).map(({ scene }) => scene),
    failure: () => Object.values(createFailureScenes()),
    notLive: () => Object.values(createNotLiveScenes()),
    ruleReading: () => Object.values(createRuleReadingScenes()),
    presence: () => Object.values(createPresenceScenes()),
  };
  it.each(Object.keys(families).filter((family) => !['K', 'presence'].includes(family)))('family %s', async (family) => {
    const reversals: string[] = [];
    probe.reversals = reversals;
    probe.pairs = 0;
    try {
      for (const scene of families[family]())
        await runScene(scene, (step) => {
          probe.where = `${scene.name} ${step}`;
        });
    } finally {
      probe.reversals = undefined;
    }
    expect(probe.pairs).toBeGreaterThan(0);
    expect(reversals).toEqual([]);
  }, 120_000);
});
