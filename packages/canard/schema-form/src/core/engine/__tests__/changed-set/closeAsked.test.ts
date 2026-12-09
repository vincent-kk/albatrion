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
import { prepareScenario } from '../scale-table/fixtures/scenarios/prepareScenario';
import { scenarios } from '../scale-table/fixtures/scenarios/scenarios';
import { sourceEngine } from '../scale-table/fixtures/sourceEngine';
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
import { dumpObserved } from './fixtures/fullWalk/observeSceneFacts';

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

const SIZES = [64, 256, 1024] as const;

/** Measured counts per scenario and size. */
const PRESENT_COUNTS: Readonly<Record<string, Record<number, CloseCounts>>> = {
  'leaf-write': {
    64: { solves: 1, closeAsked: 14, closeProbes: 13, closeComparisons: 97, closeScanned: 0, liveOrderWrites: 0, routeLookups: 1, journalIndexNodes: 14, outputChildrenRead: 78, walkChildrenRead: 0, closeChildrenRead: 0, publications: 0, loadEntries: 0, routeIndexes: 0, indexObjectRoutes: 0, rankReversals: 0 },
    256: { solves: 1, closeAsked: 14, closeProbes: 13, closeComparisons: 97, closeScanned: 0, liveOrderWrites: 0, routeLookups: 1, journalIndexNodes: 14, outputChildrenRead: 270, walkChildrenRead: 0, closeChildrenRead: 0, publications: 0, loadEntries: 0, routeIndexes: 0, indexObjectRoutes: 0, rankReversals: 0 },
    1024: { solves: 1, closeAsked: 14, closeProbes: 13, closeComparisons: 97, closeScanned: 0, liveOrderWrites: 0, routeLookups: 1, journalIndexNodes: 14, outputChildrenRead: 1038, walkChildrenRead: 0, closeChildrenRead: 0, publications: 0, loadEntries: 0, routeIndexes: 0, indexObjectRoutes: 0, rankReversals: 0 },
  },
  'loop-discovery': {
    64: { solves: 1, closeAsked: 5, closeProbes: 5, closeComparisons: 16, closeScanned: 72, liveOrderWrites: 65, routeLookups: 4, journalIndexNodes: 6, outputChildrenRead: 69, walkChildrenRead: 0, closeChildrenRead: 0, publications: 1, loadEntries: 0, routeIndexes: 0, indexObjectRoutes: 0, rankReversals: 0 },
    256: { solves: 1, closeAsked: 5, closeProbes: 5, closeComparisons: 16, closeScanned: 264, liveOrderWrites: 257, routeLookups: 4, journalIndexNodes: 6, outputChildrenRead: 261, walkChildrenRead: 0, closeChildrenRead: 0, publications: 1, loadEntries: 0, routeIndexes: 0, indexObjectRoutes: 0, rankReversals: 0 },
    1024: { solves: 1, closeAsked: 5, closeProbes: 5, closeComparisons: 16, closeScanned: 1032, liveOrderWrites: 1025, routeLookups: 4, journalIndexNodes: 6, outputChildrenRead: 1029, walkChildrenRead: 0, closeChildrenRead: 0, publications: 1, loadEntries: 0, routeIndexes: 0, indexObjectRoutes: 0, rankReversals: 0 },
  },
  'object-write': {
    64: { solves: 1, closeAsked: 67, closeProbes: 67, closeComparisons: 198, closeScanned: 0, liveOrderWrites: 0, routeLookups: 0, journalIndexNodes: 67, outputChildrenRead: 66, walkChildrenRead: 0, closeChildrenRead: 0, publications: 0, loadEntries: 0, routeIndexes: 0, indexObjectRoutes: 0, rankReversals: 0 },
    256: { solves: 1, closeAsked: 259, closeProbes: 259, closeComparisons: 774, closeScanned: 0, liveOrderWrites: 0, routeLookups: 0, journalIndexNodes: 259, outputChildrenRead: 258, walkChildrenRead: 0, closeChildrenRead: 0, publications: 0, loadEntries: 0, routeIndexes: 0, indexObjectRoutes: 0, rankReversals: 0 },
    1024: { solves: 1, closeAsked: 1027, closeProbes: 1027, closeComparisons: 3078, closeScanned: 0, liveOrderWrites: 0, routeLookups: 0, journalIndexNodes: 1027, outputChildrenRead: 1026, walkChildrenRead: 0, closeChildrenRead: 0, publications: 0, loadEntries: 0, routeIndexes: 0, indexObjectRoutes: 0, rankReversals: 0 },
  },
  load: {
    64: { solves: 1, closeAsked: 0, closeProbes: 0, closeComparisons: 0, closeScanned: 0, liveOrderWrites: 256, routeLookups: 0, journalIndexNodes: 0, outputChildrenRead: 255, walkChildrenRead: 0, closeChildrenRead: 0, publications: 256, loadEntries: 256, routeIndexes: 0, indexObjectRoutes: 64, rankReversals: 0 },
    256: { solves: 1, closeAsked: 0, closeProbes: 0, closeComparisons: 0, closeScanned: 0, liveOrderWrites: 1024, routeLookups: 0, journalIndexNodes: 0, outputChildrenRead: 1023, walkChildrenRead: 0, closeChildrenRead: 0, publications: 1024, loadEntries: 1024, routeIndexes: 0, indexObjectRoutes: 256, rankReversals: 0 },
    1024: { solves: 1, closeAsked: 0, closeProbes: 0, closeComparisons: 0, closeScanned: 0, liveOrderWrites: 4096, routeLookups: 0, journalIndexNodes: 0, outputChildrenRead: 4095, walkChildrenRead: 0, closeChildrenRead: 0, publications: 4096, loadEntries: 4096, routeIndexes: 0, indexObjectRoutes: 1024, rankReversals: 0 },
  },
  'load-defaults': {
    64: { solves: 65, closeAsked: 2144, closeProbes: 2081, closeComparisons: 4746, closeScanned: 0, liveOrderWrites: 65, routeLookups: 2016, journalIndexNodes: 2144, outputChildrenRead: 4160, walkChildrenRead: 0, closeChildrenRead: 0, publications: 65, loadEntries: 2209, routeIndexes: 0, indexObjectRoutes: 0, rankReversals: 0 },
    256: { solves: 257, closeAsked: 33152, closeProbes: 32897, closeComparisons: 69132, closeScanned: 0, liveOrderWrites: 257, routeLookups: 32640, journalIndexNodes: 33152, outputChildrenRead: 65792, walkChildrenRead: 0, closeChildrenRead: 0, publications: 257, loadEntries: 33409, routeIndexes: 0, indexObjectRoutes: 0, rankReversals: 0 },
    1024: { solves: 1025, closeAsked: 525824, closeProbes: 524801, closeComparisons: 1067022, closeScanned: 0, liveOrderWrites: 1025, routeLookups: 523776, journalIndexNodes: 525824, outputChildrenRead: 1049600, walkChildrenRead: 0, closeChildrenRead: 0, publications: 1025, loadEntries: 526849, routeIndexes: 0, indexObjectRoutes: 0, rankReversals: 0 },
  },
  'array-front-insert': {
    64: { solves: 1, closeAsked: 18, closeProbes: 18, closeComparisons: 54, closeScanned: 100, liveOrderWrites: 81, routeLookups: 1, journalIndexNodes: 19, outputChildrenRead: 82, walkChildrenRead: 0, closeChildrenRead: 0, publications: 17, loadEntries: 0, routeIndexes: 0, indexObjectRoutes: 0, rankReversals: 0 },
    256: { solves: 1, closeAsked: 18, closeProbes: 18, closeComparisons: 54, closeScanned: 292, liveOrderWrites: 273, routeLookups: 1, journalIndexNodes: 19, outputChildrenRead: 274, walkChildrenRead: 0, closeChildrenRead: 0, publications: 17, loadEntries: 0, routeIndexes: 0, indexObjectRoutes: 0, rankReversals: 0 },
    1024: { solves: 1, closeAsked: 18, closeProbes: 18, closeComparisons: 54, closeScanned: 1060, liveOrderWrites: 1041, routeLookups: 1, journalIndexNodes: 19, outputChildrenRead: 1042, walkChildrenRead: 0, closeChildrenRead: 0, publications: 17, loadEntries: 0, routeIndexes: 0, indexObjectRoutes: 0, rankReversals: 0 },
  },
  'context-change': {
    64: { solves: 1, closeAsked: 2, closeProbes: 1, closeComparisons: 3, closeScanned: 0, liveOrderWrites: 0, routeLookups: 1, journalIndexNodes: 2, outputChildrenRead: 65, walkChildrenRead: 0, closeChildrenRead: 0, publications: 0, loadEntries: 0, routeIndexes: 0, indexObjectRoutes: 0, rankReversals: 0 },
    256: { solves: 1, closeAsked: 2, closeProbes: 1, closeComparisons: 3, closeScanned: 0, liveOrderWrites: 0, routeLookups: 1, journalIndexNodes: 2, outputChildrenRead: 257, walkChildrenRead: 0, closeChildrenRead: 0, publications: 0, loadEntries: 0, routeIndexes: 0, indexObjectRoutes: 0, rankReversals: 0 },
    1024: { solves: 1, closeAsked: 2, closeProbes: 1, closeComparisons: 3, closeScanned: 0, liveOrderWrites: 0, routeLookups: 1, journalIndexNodes: 2, outputChildrenRead: 1025, walkChildrenRead: 0, closeChildrenRead: 0, publications: 0, loadEntries: 0, routeIndexes: 0, indexObjectRoutes: 0, rankReversals: 0 },
  },
  'subtree-reset': {
    64: { solves: 1, closeAsked: 18, closeProbes: 17, closeComparisons: 51, closeScanned: 0, liveOrderWrites: 0, routeLookups: 1, journalIndexNodes: 18, outputChildrenRead: 81, walkChildrenRead: 0, closeChildrenRead: 0, publications: 0, loadEntries: 18, routeIndexes: 0, indexObjectRoutes: 0, rankReversals: 0 },
    256: { solves: 1, closeAsked: 18, closeProbes: 17, closeComparisons: 51, closeScanned: 0, liveOrderWrites: 0, routeLookups: 1, journalIndexNodes: 18, outputChildrenRead: 273, walkChildrenRead: 0, closeChildrenRead: 0, publications: 0, loadEntries: 18, routeIndexes: 0, indexObjectRoutes: 0, rankReversals: 0 },
    1024: { solves: 1, closeAsked: 18, closeProbes: 17, closeComparisons: 51, closeScanned: 0, liveOrderWrites: 0, routeLookups: 1, journalIndexNodes: 18, outputChildrenRead: 1041, walkChildrenRead: 0, closeChildrenRead: 0, publications: 0, loadEntries: 18, routeIndexes: 0, indexObjectRoutes: 0, rankReversals: 0 },
  },
  'batch-write': {
    64: { solves: 64, closeAsked: 128, closeProbes: 64, closeComparisons: 713, closeScanned: 0, liveOrderWrites: 0, routeLookups: 64, journalIndexNodes: 128, outputChildrenRead: 4096, walkChildrenRead: 0, closeChildrenRead: 0, publications: 0, loadEntries: 0, routeIndexes: 0, indexObjectRoutes: 0, rankReversals: 0 },
    256: { solves: 256, closeAsked: 512, closeProbes: 256, closeComparisons: 3851, closeScanned: 0, liveOrderWrites: 0, routeLookups: 256, journalIndexNodes: 512, outputChildrenRead: 65536, walkChildrenRead: 0, closeChildrenRead: 0, publications: 0, loadEntries: 0, routeIndexes: 0, indexObjectRoutes: 0, rankReversals: 0 },
    1024: { solves: 1024, closeAsked: 2048, closeProbes: 1024, closeComparisons: 19469, closeScanned: 0, liveOrderWrites: 0, routeLookups: 1024, journalIndexNodes: 2048, outputChildrenRead: 1048576, walkChildrenRead: 0, closeChildrenRead: 0, publications: 0, loadEntries: 0, routeIndexes: 0, indexObjectRoutes: 0, rankReversals: 0 },
  },
  commit: {
    64: { solves: 1, closeAsked: 2, closeProbes: 1, closeComparisons: 3, closeScanned: 0, liveOrderWrites: 0, routeLookups: 1, journalIndexNodes: 2, outputChildrenRead: 64, walkChildrenRead: 0, closeChildrenRead: 0, publications: 0, loadEntries: 0, routeIndexes: 0, indexObjectRoutes: 0, rankReversals: 0 },
    256: { solves: 1, closeAsked: 2, closeProbes: 1, closeComparisons: 3, closeScanned: 0, liveOrderWrites: 0, routeLookups: 1, journalIndexNodes: 2, outputChildrenRead: 256, walkChildrenRead: 0, closeChildrenRead: 0, publications: 0, loadEntries: 0, routeIndexes: 0, indexObjectRoutes: 0, rankReversals: 0 },
    1024: { solves: 1, closeAsked: 2, closeProbes: 1, closeComparisons: 3, closeScanned: 0, liveOrderWrites: 0, routeLookups: 1, journalIndexNodes: 2, outputChildrenRead: 1024, walkChildrenRead: 0, closeChildrenRead: 0, publications: 0, loadEntries: 0, routeIndexes: 0, indexObjectRoutes: 0, rankReversals: 0 },
  },
  delivery: {
    64: { solves: 1, closeAsked: 2, closeProbes: 1, closeComparisons: 3, closeScanned: 0, liveOrderWrites: 0, routeLookups: 1, journalIndexNodes: 2, outputChildrenRead: 81, walkChildrenRead: 0, closeChildrenRead: 0, publications: 0, loadEntries: 0, routeIndexes: 0, indexObjectRoutes: 0, rankReversals: 0 },
    256: { solves: 1, closeAsked: 2, closeProbes: 1, closeComparisons: 3, closeScanned: 0, liveOrderWrites: 0, routeLookups: 1, journalIndexNodes: 2, outputChildrenRead: 273, walkChildrenRead: 0, closeChildrenRead: 0, publications: 0, loadEntries: 0, routeIndexes: 0, indexObjectRoutes: 0, rankReversals: 0 },
    1024: { solves: 1, closeAsked: 2, closeProbes: 1, closeComparisons: 3, closeScanned: 0, liveOrderWrites: 0, routeLookups: 1, journalIndexNodes: 2, outputChildrenRead: 1041, walkChildrenRead: 0, closeChildrenRead: 0, publications: 0, loadEntries: 0, routeIndexes: 0, indexObjectRoutes: 0, rankReversals: 0 },
  },
};

/**
 * Measure one scenario at one size.
 * @param createScenario - Scale scenario factory
 * @param size - Scenario width
 * @returns The counts of its measured operation
 */
function measureClose(
  createScenario: (typeof scenarios)[keyof typeof scenarios],
  size: number,
): CloseCounts {
  const counts: CloseCounts = {
    solves: 0,
    closeAsked: 0,
    closeProbes: 0,
    closeComparisons: 0,
    closeScanned: 0,
    liveOrderWrites: 0,
    routeLookups: 0,
    journalIndexNodes: 0,
    outputChildrenRead: 0,
    walkChildrenRead: 0,
    closeChildrenRead: 0,
    publications: 0,
    loadEntries: 0,
    routeIndexes: 0,
    indexObjectRoutes: 0,
    rankReversals: 0,
  };
  try {
    const run = prepareScenario(createScenario(size), sourceEngine);
    probe.counts = counts;
    run();
  } finally {
    probe.counts = undefined;
  }
  return counts;
}

describe('closeAsked: the driver and the asked close per measured scale operation', () => {
  it.each(Object.entries(scenarios))('%s', (name, createScenario) => {
    const observed: Record<number, CloseCounts> = {};
    for (const size of SIZES) {
      const counts = measureClose(createScenario, size);
      expect(counts.closeChildrenRead).toBe(0);
      expect(counts.routeIndexes).toBe(0);
      observed[size] = counts;
    }
    dumpObserved(name, observed);
    expect(observed).toEqual(PRESENT_COUNTS[name]);
  }, 120_000);
});

describe('the child count the routing reads', () => {
  it('counts the root\'s children on a leaf write at 1,024 before its output builds any child list', () => {
    const countFirst = { count: 0, childrenRead: 0 };
    try {
      const run = prepareScenario(scenarios['leaf-write'](1024), sourceEngine);
      probe.countFirst = countFirst;
      run();
    } finally {
      probe.countFirst = undefined;
    }
    expect(countFirst).toEqual({ count: 1026, childrenRead: 0 });
  });
});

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
  it.each(Object.keys(families))('family %s', async (family) => {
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
