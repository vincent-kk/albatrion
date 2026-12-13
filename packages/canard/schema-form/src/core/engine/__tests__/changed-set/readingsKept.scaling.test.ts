// Slice 6 count `readingsKept` (amended design, section 4, commit 1): per scale scenario at 64,
// 256 and 1,024, the live readings of the measured operation that are the preceding view's
// object for the same lifetime. The view publishes the held reading whenever every member equals
// it, model values by identity; the test's own count `readingsEqual` compares model values by the
// strict producing equality, so a reading whose model value is a new object of equal content is
// equal there and not kept (one per size on context-change), and every live reading is visited.
import { expect, it } from 'vitest';

import { keptCounts } from '../scale-table/fixtures/counts/countReadingsKept';
import { measureScenario } from '../scale-table/fixtures/measureScenario';
import { scenarios } from '../scale-table/fixtures/scenarios/scenarios';

/** Form sizes measured for each scenario. */
const SIZES = [64, 256, 1_024] as const;

/** The counts of one measured operation. */
type KeptCounts = typeof keptCounts;

/** Kept, equal and live readings per scenario and size. */
const KEPT_COUNTS: Readonly<Record<string, Record<number, KeptCounts>>> = {
  'leaf-write': {
    64: { readingsKept: 65, readingsEqual: 65, liveReadings: 79 },
    256: { readingsKept: 257, readingsEqual: 257, liveReadings: 271 },
    1024: { readingsKept: 1025, readingsEqual: 1025, liveReadings: 1039 },
  },
  'loop-discovery': {
    64: { readingsKept: 64, readingsEqual: 64, liveReadings: 70 },
    256: { readingsKept: 256, readingsEqual: 256, liveReadings: 262 },
    1024: { readingsKept: 1024, readingsEqual: 1024, liveReadings: 1030 },
  },
  'object-write': {
    64: { readingsKept: 65, readingsEqual: 65, liveReadings: 67 },
    256: { readingsKept: 257, readingsEqual: 257, liveReadings: 259 },
    1024: { readingsKept: 1025, readingsEqual: 1025, liveReadings: 1027 },
  },
  load: {
    64: { readingsKept: 0, readingsEqual: 0, liveReadings: 256 },
    256: { readingsKept: 0, readingsEqual: 0, liveReadings: 1024 },
    1024: { readingsKept: 0, readingsEqual: 0, liveReadings: 4096 },
  },
  'load-defaults': {
    64: { readingsKept: 4032, readingsEqual: 4032, liveReadings: 4225 },
    256: { readingsKept: 65_280, readingsEqual: 65_280, liveReadings: 66_049 },
    1024: { readingsKept: 1_047_552, readingsEqual: 1_047_552, liveReadings: 1_050_625 },
  },
  'array-front-insert': {
    64: { readingsKept: 64, readingsEqual: 64, liveReadings: 83 },
    256: { readingsKept: 256, readingsEqual: 256, liveReadings: 275 },
    1024: { readingsKept: 1024, readingsEqual: 1024, liveReadings: 1043 },
  },
  'context-change': {
    64: { readingsKept: 64, readingsEqual: 65, liveReadings: 66 },
    256: { readingsKept: 256, readingsEqual: 257, liveReadings: 258 },
    1024: { readingsKept: 1024, readingsEqual: 1025, liveReadings: 1026 },
  },
  'subtree-reset': {
    64: { readingsKept: 64, readingsEqual: 64, liveReadings: 82 },
    256: { readingsKept: 256, readingsEqual: 256, liveReadings: 274 },
    1024: { readingsKept: 1024, readingsEqual: 1024, liveReadings: 1042 },
  },
  'batch-write': {
    64: { readingsKept: 4032, readingsEqual: 4032, liveReadings: 4160 },
    256: { readingsKept: 65_280, readingsEqual: 65_280, liveReadings: 65_792 },
    1024: { readingsKept: 1_047_552, readingsEqual: 1_047_552, liveReadings: 1_049_600 },
  },
  commit: {
    64: { readingsKept: 63, readingsEqual: 63, liveReadings: 65 },
    256: { readingsKept: 255, readingsEqual: 255, liveReadings: 257 },
    1024: { readingsKept: 1023, readingsEqual: 1023, liveReadings: 1025 },
  },
  delivery: {
    64: { readingsKept: 80, readingsEqual: 80, liveReadings: 82 },
    256: { readingsKept: 272, readingsEqual: 272, liveReadings: 274 },
    1024: { readingsKept: 1040, readingsEqual: 1040, liveReadings: 1042 },
  },
};

/**
 * Measure one scenario at one size.
 * @param name - Scale scenario
 * @param size - Number of unrelated fields
 * @returns The kept, equal and live readings of the measured operation
 */
const measure = (name: keyof typeof scenarios, size: number): KeptCounts => {
  keptCounts.readingsKept = 0;
  keptCounts.readingsEqual = 0;
  keptCounts.liveReadings = 0;
  const counts = measureScenario(scenarios[name](size));
  if (counts === 'over the time cap')
    throw new Error(`${name} at ${size}: ${counts}`);
  return { ...keptCounts };
};

for (const name of Object.keys(scenarios) as (keyof typeof scenarios)[])
  it(`keeps every reading equal to the held one on ${name}`, () => {
    const observed: Record<number, KeptCounts> = {};
    for (const size of SIZES) observed[size] = measure(name, size);
    expect(observed).toEqual(KEPT_COUNTS[name]);
    for (const size of SIZES)
      expect(observed[size].readingsKept).toBeLessThanOrEqual(observed[size].readingsEqual);
  }, 480_000);
