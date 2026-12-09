// Review claim M4 on the path read of slice 6 S2, run: per measured scale operation (the operation
// only, after its preparation, like the scale table) at 64, 256 and 1,024, the `get` calls of the
// Solve's path lookup by reader, the occurrences those reads descend through (calls of
// `selectProjectedChildren` inside them) and the child route maps built for them (count and total
// entries). Readers: `exhaustedMembers`, `equations` (collectEquationEvaluations, every unlabelled
// read, flag outcomes included) and `calculateSolution` (its one read on an array failure, the last
// read of such a Solve). Rows: leaf-write, commit, context-change, and a form with a `visible` flag
// on every field under a fixed leaf write. D140: a flag is an equation outcome, looked up only
// when its Solve called it, so the flag rows read once at every n where the view's flag pass read n.
import { describe, expect, it, vi } from 'vitest';

import { createFlatSchema } from '../scale-table/fixtures/scenarios/createFlatSchema';
import { createFlatValue } from '../scale-table/fixtures/scenarios/createFlatValue';
import { prepareScenario } from '../scale-table/fixtures/scenarios/prepareScenario';
import { requireNode } from '../scale-table/fixtures/scenarios/requireNode';
import { scenarios } from '../scale-table/fixtures/scenarios/scenarios';
import type { Scenario } from '../scale-table/fixtures/scenarios/types';
import { sourceEngine } from '../scale-table/fixtures/sourceEngine';
import { dumpObserved } from './fixtures/fullWalk/observeSceneFacts';
import {
  type ObservedPathRead,
  disarmEngineProbe,
  engineProbe,
} from './fixtures/probe/engineProbe';

// Hoisted above every import, so the engine mocks install before any engine module loads.
await vi.hoisted(() => import('./fixtures/probe/installEngineProbe'));

/** Counts of one reader over the measured operation. */
interface ReaderCounts {
  reads: number;
  steps: number;
  routeBuilds: number;
  routeEntries: number;
}

/** Counts of one measured operation: its Solves and, per reader that read, its counts. */
interface PathReadCounts {
  solves: number;
  readers: Record<string, ReaderCounts>;
}

const SIZES = [64, 256, 1024] as const;

/**
 * n leaves, each with a `visible` flag that reads a fixed sibling, under a fixed leaf write.
 * @param size - Number of flagged leaves
 * @returns The scenario
 */
const flagOnEveryField = (size: number): Scenario => ({
  description: 'n leaves each with a visible flag, one leaf written.',
  schema: createFlatSchema(
    size,
    { type: 'number', controls: { visible: '../w === 0' } },
    { w: { type: 'number' } },
  ),
  initialValue: { w: 0, ...createFlatValue(size, 0) },
  prepare(root) {
    const node = requireNode(root, '/v0');
    return () => node.setValue(1);
  },
});

const ROWS: Readonly<Record<string, (size: number) => Scenario>> = {
  'leaf-write': scenarios['leaf-write'],
  commit: scenarios.commit,
  'context-change': scenarios['context-change'],
  'flag on every field': flagOnEveryField,
};

/**
 * Measure one row at one size.
 * @param createScenario - Scenario factory
 * @param size - Scenario width
 * @returns The counts of its measured operation
 */
function measurePathReads(
  createScenario: (size: number) => Scenario,
  size: number,
): PathReadCounts {
  const counts: PathReadCounts = { solves: 0, readers: {} };
  let isMeasuring = false;
  let reads: ObservedPathRead[] = [];
  engineProbe.onSolveStart = () => {
    reads = [];
  };
  engineProbe.onPathRead = (read) => {
    if (isMeasuring) reads.push(read);
  };
  engineProbe.onSolve = ({ result }) => {
    if (!isMeasuring) return;
    counts.solves++;
    const hasArrayFailure =
      result.kind === 'budget' && result.failure.kind === 'arrayExpansion';
    reads.forEach((read, index) => {
      const reader =
        read.reader !== 'unlabeled'
          ? read.reader
          : hasArrayFailure && index === reads.length - 1
            ? 'calculateSolution'
            : 'equations';
      const total = (counts.readers[reader] ??= {
        reads: 0,
        steps: 0,
        routeBuilds: 0,
        routeEntries: 0,
      });
      total.reads++;
      total.steps += read.steps;
      total.routeBuilds += read.routeBuilds;
      total.routeEntries += read.routeEntries;
    });
  };
  try {
    const run = prepareScenario(createScenario(size), sourceEngine);
    isMeasuring = true;
    run();
  } finally {
    disarmEngineProbe();
  }
  return counts;
}

describe('path reads per measured scale operation: reads stay fixed in n on a fixed change, route entries are none', () => {
  it.each(Object.entries(ROWS))(
    '%s',
    (name, createScenario) => {
      const observed: Record<number, PathReadCounts> = {};
      for (const size of SIZES)
        observed[size] = measurePathReads(createScenario, size);
      dumpObserved(name, observed);
      expect(observed).toEqual(PRESENT_COUNTS[name]);
    },
    120_000,
  );
});

/**
 * Today's counts per row and size. On a fixed change, the flag reads of the flagged form grow with
 * n; no read builds a route map, since each descends by the projection's own child index.
 */
const PRESENT_COUNTS: Readonly<Record<string, Record<number, PathReadCounts>>> =
  {
    'leaf-write': {
      '64': {
        solves: 1,
        readers: {
          equations: {
            reads: 1,
            steps: 12,
            routeBuilds: 0,
            routeEntries: 0,
          },
        },
      },
      '256': {
        solves: 1,
        readers: {
          equations: {
            reads: 1,
            steps: 12,
            routeBuilds: 0,
            routeEntries: 0,
          },
        },
      },
      '1024': {
        solves: 1,
        readers: {
          equations: {
            reads: 1,
            steps: 12,
            routeBuilds: 0,
            routeEntries: 0,
          },
        },
      },
    },
    commit: {
      '64': {
        solves: 1,
        readers: {},
      },
      '256': {
        solves: 1,
        readers: {},
      },
      '1024': {
        solves: 1,
        readers: {},
      },
    },
    'context-change': {
      '64': {
        solves: 1,
        readers: {
          equations: {
            reads: 1,
            steps: 1,
            routeBuilds: 0,
            routeEntries: 0,
          },
        },
      },
      '256': {
        solves: 1,
        readers: {
          equations: {
            reads: 1,
            steps: 1,
            routeBuilds: 0,
            routeEntries: 0,
          },
        },
      },
      '1024': {
        solves: 1,
        readers: {
          equations: {
            reads: 1,
            steps: 1,
            routeBuilds: 0,
            routeEntries: 0,
          },
        },
      },
    },
    'flag on every field': {
      '64': {
        solves: 1,
        readers: {
          equations: {
            reads: 1,
            steps: 1,
            routeBuilds: 0,
            routeEntries: 0,
          },
        },
      },
      '256': {
        solves: 1,
        readers: {
          equations: {
            reads: 1,
            steps: 1,
            routeBuilds: 0,
            routeEntries: 0,
          },
        },
      },
      '1024': {
        solves: 1,
        readers: {
          equations: {
            reads: 1,
            steps: 1,
            routeBuilds: 0,
            routeEntries: 0,
          },
        },
      },
    },
  };
