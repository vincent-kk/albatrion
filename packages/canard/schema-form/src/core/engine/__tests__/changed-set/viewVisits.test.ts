// Slice 6 count `viewVisits` (design section 5): per scale scenario at 64, 256 and 1,024, the frames
// the view walk takes in the measured operation, counted like the scale table (the operation only,
// after its preparation). The existing `solvedViewFieldVisits` counts the same calls of the mocked
// takeProjectedReading; so that a walk which stops calling it cannot read 0 unseen, this judge also
// counts the live readings that are not the predecessor's object and requires visits to cover them.
// `liveKeys` is the number of keys the loop at operation/operation.ts:367 iterates (one per live
// field of each Solve's view).
import { describe, expect, it, vi } from 'vitest';

import { prepareScenario } from '../scale-table/fixtures/scenarios/prepareScenario';
import { scenarios } from '../scale-table/fixtures/scenarios/scenarios';
import { sourceEngine } from '../scale-table/fixtures/sourceEngine';
import { disarmFullWalkProbe, fullWalkProbe } from './fixtures/fullWalk/fullWalkProbe';
import { dumpObserved } from './fixtures/fullWalk/observeSceneFacts';

// Hoisted above every import, so the engine mocks install before any engine module loads.
await vi.hoisted(() => import('./fixtures/fullWalk/installFullWalkProbe'));

/** The counts of one measured operation. */
interface ViewCounts {
  solves: number;
  viewVisits: number;
  freshReadings: number;
  liveKeys: number;
}

/** Sizes of the design's table; batch-write and load-defaults walk about a million frames at 1,024. */
const SIZES = [64, 256, 1024] as const;

/** Today's counts per scenario and size. */
const PRESENT_COUNTS: Readonly<Record<string, Record<number, ViewCounts>>> = {
  'leaf-write': {
    64: { solves: 1, viewVisits: 79, freshReadings: 14, liveKeys: 79 },
    256: { solves: 1, viewVisits: 271, freshReadings: 14, liveKeys: 271 },
    1024: { solves: 1, viewVisits: 1039, freshReadings: 14, liveKeys: 1039 },
  },
  'loop-discovery': {
    64: { solves: 1, viewVisits: 70, freshReadings: 6, liveKeys: 70 },
    256: { solves: 1, viewVisits: 262, freshReadings: 6, liveKeys: 262 },
    1024: { solves: 1, viewVisits: 1030, freshReadings: 6, liveKeys: 1030 },
  },
  'object-write': {
    64: { solves: 1, viewVisits: 67, freshReadings: 2, liveKeys: 67 },
    256: { solves: 1, viewVisits: 259, freshReadings: 2, liveKeys: 259 },
    1024: { solves: 1, viewVisits: 1027, freshReadings: 2, liveKeys: 1027 },
  },
  load: {
    64: { solves: 1, viewVisits: 256, freshReadings: 256, liveKeys: 256 },
    256: { solves: 1, viewVisits: 1024, freshReadings: 1024, liveKeys: 1024 },
    1024: { solves: 1, viewVisits: 4096, freshReadings: 4096, liveKeys: 4096 },
  },
  'load-defaults': {
    64: { solves: 65, viewVisits: 4225, freshReadings: 4225, liveKeys: 4225 },
    256: { solves: 257, viewVisits: 66049, freshReadings: 66049, liveKeys: 66049 },
    1024: { solves: 1025, viewVisits: 1050625, freshReadings: 1050625, liveKeys: 1050625 },
  },
  'array-front-insert': {
    64: { solves: 1, viewVisits: 83, freshReadings: 19, liveKeys: 83 },
    256: { solves: 1, viewVisits: 275, freshReadings: 19, liveKeys: 275 },
    1024: { solves: 1, viewVisits: 1043, freshReadings: 19, liveKeys: 1043 },
  },
  'context-change': {
    64: { solves: 1, viewVisits: 66, freshReadings: 2, liveKeys: 66 },
    256: { solves: 1, viewVisits: 258, freshReadings: 2, liveKeys: 258 },
    1024: { solves: 1, viewVisits: 1026, freshReadings: 2, liveKeys: 1026 },
  },
  'subtree-reset': {
    64: { solves: 1, viewVisits: 82, freshReadings: 18, liveKeys: 82 },
    256: { solves: 1, viewVisits: 274, freshReadings: 18, liveKeys: 274 },
    1024: { solves: 1, viewVisits: 1042, freshReadings: 18, liveKeys: 1042 },
  },
  'batch-write': {
    64: { solves: 64, viewVisits: 4160, freshReadings: 128, liveKeys: 4160 },
    256: { solves: 256, viewVisits: 65792, freshReadings: 512, liveKeys: 65792 },
    1024: { solves: 1024, viewVisits: 1049600, freshReadings: 2048, liveKeys: 1049600 },
  },
  commit: {
    64: { solves: 1, viewVisits: 65, freshReadings: 2, liveKeys: 65 },
    256: { solves: 1, viewVisits: 257, freshReadings: 2, liveKeys: 257 },
    1024: { solves: 1, viewVisits: 1025, freshReadings: 2, liveKeys: 1025 },
  },
  delivery: {
    64: { solves: 1, viewVisits: 82, freshReadings: 18, liveKeys: 82 },
    256: { solves: 1, viewVisits: 274, freshReadings: 18, liveKeys: 274 },
    1024: { solves: 1, viewVisits: 1042, freshReadings: 18, liveKeys: 1042 },
  },
};

/**
 * Measure one scenario at one size.
 * @param createScenario - Scale scenario factory
 * @param size - Scenario width
 * @returns The counts of its measured operation
 */
function measureViewVisits(
  createScenario: (typeof scenarios)[keyof typeof scenarios],
  size: number,
): ViewCounts {
  const counts: ViewCounts = { solves: 0, viewVisits: 0, freshReadings: 0, liveKeys: 0 };
  let isMeasuring = false;
  fullWalkProbe.runsFrozenWalk = false;
  fullWalkProbe.onView = ({ frames, product, input }) => {
    if (!isMeasuring || !product) return;
    counts.solves++;
    counts.viewVisits += frames.length;
    counts.liveKeys += product.view.fields.size;
    const previous = input.canonicalBindings?.previous?.fields;
    for (const [instance, reading] of product.view.fields)
      if (previous?.get(instance) !== reading) counts.freshReadings++;
  };
  try {
    const run = prepareScenario(createScenario(size), sourceEngine);
    isMeasuring = true;
    run();
  } finally {
    disarmFullWalkProbe();
  }
  return counts;
}

describe('viewVisits: the view walk per measured scale operation', () => {
  it.each(Object.entries(scenarios))('%s', (name, createScenario) => {
    const observed: Record<number, ViewCounts> = {};
    for (const size of SIZES) {
      const counts = measureViewVisits(createScenario, size);
      expect(counts.viewVisits).toBeGreaterThanOrEqual(counts.freshReadings);
      observed[size] = counts;
    }
    dumpObserved(name, observed);
    expect(observed).toEqual(PRESENT_COUNTS[name]);
  }, 120_000);
});
