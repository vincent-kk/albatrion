// The scale flags family: n leaves, leaf i carrying a `visible` flag that reads leaf i-1 and leaf 0's
// reading the context. Counted per measured operation at 64, 256 and 1,024 with the scale table's
// counters: the flag calls (every expression call here is a flag's), the flag equations bound and
// the relation's upkeep. A fixed change keeps every count fixed in n; only the load grows with n.
import { describe, expect, it, vi } from 'vitest';

import '../scale-table/fixtures/counts/countCommitWork';
import '../scale-table/fixtures/counts/countDeliveryWork';
import '../scale-table/fixtures/counts/countGraphWork';
import '../scale-table/fixtures/counts/countProjectionWork';
import '../scale-table/fixtures/counts/countPublicationWork';
import '../scale-table/fixtures/counts/countScheduleWork';
import '../scale-table/fixtures/counts/countSolverWork';
import { measurement } from '../scale-table/fixtures/counts/counts';
import { measureScenario } from '../scale-table/fixtures/measureScenario';
import { createFlatSchema } from '../scale-table/fixtures/scenarios/createFlatSchema';
import { createFlatValue } from '../scale-table/fixtures/scenarios/createFlatValue';
import { requireNode } from '../scale-table/fixtures/scenarios/requireNode';
import type { Scenario } from '../scale-table/fixtures/scenarios/types';
import { dumpObserved } from './fixtures/fullWalk/observeSceneFacts';

/** Flag equations the measured operation bound, and the read incidences it indexed for them. */
const bound = { flagEquations: 0, flagReaderEntries: 0 };

vi.mock(
  '../../settle/solve/utils/graph/equationDependencies/indexEquationReads/visitEquationReads',
  async (importOriginal) => {
    const actual = await importOriginal<
      typeof import('../../settle/solve/utils/graph/equationDependencies/indexEquationReads/visitEquationReads')
    >();
    const visitEquationReads: typeof actual.visitEquationReads = (equation, trimmed, load, visit) =>
      actual.visitEquationReads(equation, trimmed, load, (...incidence) => {
        if (measurement.current && equation.kind === 'flag') bound.flagReaderEntries++;
        visit(...incidence);
      });
    return { ...actual, visitEquationReads };
  },
);

vi.mock('../../settle/solve/utils/flags/collectFlags', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../settle/solve/utils/flags/collectFlags')>();
  const collectFlags: typeof actual.collectFlags = (...args) => {
    const equations = actual.collectFlags(...args);
    if (measurement.current) bound.flagEquations += equations.length;
    return equations;
  };
  return { ...actual, collectFlags };
});

const SIZES = [64, 256, 1024] as const;

/**
 * The family's form at one size: `v0` reads the context, `v<i>` reads `v<i-1>`.
 * @param size - Number of flagged leaves
 * @returns Schema and load value
 */
function createFlagForm(size: number): Pick<Scenario, 'schema' | 'initialValue' | 'context'> {
  const schema = createFlatSchema(size);
  const properties = (schema as { properties: Record<string, object> }).properties;
  for (let index = 0; index < size; index++)
    properties[`v${index}`] = {
      type: 'number',
      controls: { visible: index === 0 ? '@.shown' : `../v${index - 1} === 0` },
    };
  return { schema, initialValue: createFlatValue(size, 0), context: { shown: true } };
}

/** The measured operations of the family. */
const ROWS: Readonly<Record<string, (size: number) => Scenario>> = {
  load: (size) => ({ description: 'load n flagged leaves', ...createFlagForm(size) }),
  'write a leaf no flag reads': (size) => ({
    description: 'write the last leaf, which no flag reads',
    ...createFlagForm(size),
    prepare(root) {
      const node = requireNode(root, `/v${size - 1}`);
      return () => node.setValue(1);
    },
  }),
  'write a leaf one flag reads': (size) => ({
    description: 'write a middle leaf, which the next leaf\'s flag reads',
    ...createFlagForm(size),
    prepare(root) {
      const node = requireNode(root, `/v${size / 2}`);
      return () => node.setValue(1);
    },
  }),
  'context change': (size) => ({
    description: 'change the context, which only v0\'s flag reads',
    ...createFlagForm(size),
    prepare(root, engine) {
      return () => engine.setContext!(root, { shown: false });
    },
  }),
};

/** The counters this family pins: calls, binding and the relation's upkeep. */
const KEYS = [
  'solves',
  'equationEvaluations',
  'equationsEnumerated',
  'dependencyRegistrations',
  'dependencyWriterLookups',
  'graphRowsVisited',
  'componentsEvaluated',
  'componentEntriesVisited',
  'registersChanged',
  'liveCertificates',
] as const;

/**
 * Count one row at one size.
 * @param createScenario - The row's scenario factory
 * @param size - Number of flagged leaves
 * @returns The pinned counters and the flag equations bound
 */
function measureRow(createScenario: (size: number) => Scenario, size: number) {
  bound.flagEquations = 0;
  bound.flagReaderEntries = 0;
  const counts = measureScenario(createScenario(size));
  if (counts === 'over the time cap') throw new Error(`size ${size} is over the time cap`);
  return {
    ...Object.fromEntries(KEYS.map((key) => [key, counts[key]])),
    flagEquationsBound: bound.flagEquations,
    flagReaderEntries: bound.flagReaderEntries,
  };
}

describe('scale flags: a fixed change counts the same at every n, the load counts n', () => {
  for (const [name, createScenario] of Object.entries(ROWS))
    it(name, () => {
      const observed = Object.fromEntries(SIZES.map((size) => [size, measureRow(createScenario, size)]));
      dumpObserved(`scale flags ${name}`, observed);
      expect(observed).toEqual(SCALE_FLAGS[name]);
    }, 120_000);
});

/**
 * Counts by row and size, measured. Each flag indexes three read incidences (its read, its
 * target's liveness and selection, the shared container's strategy). A write visits the written
 * leaf's own flag (its read of that field's liveness) and reuses it: one component, no call (D140).
 */
const SCALE_FLAGS: Readonly<Record<string, unknown>> = {
  "load": {
    "64": {
      "solves": 1,
      "equationEvaluations": 64,
      "equationsEnumerated": 64,
      "dependencyRegistrations": 0,
      "dependencyWriterLookups": 64,
      "graphRowsVisited": 128,
      "componentsEvaluated": 64,
      "componentEntriesVisited": 64,
      "registersChanged": 0,
      "liveCertificates": 0,
      "flagEquationsBound": 64,
      "flagReaderEntries": 192
    },
    "256": {
      "solves": 1,
      "equationEvaluations": 256,
      "equationsEnumerated": 256,
      "dependencyRegistrations": 0,
      "dependencyWriterLookups": 256,
      "graphRowsVisited": 512,
      "componentsEvaluated": 256,
      "componentEntriesVisited": 256,
      "registersChanged": 0,
      "liveCertificates": 0,
      "flagEquationsBound": 256,
      "flagReaderEntries": 768
    },
    "1024": {
      "solves": 1,
      "equationEvaluations": 1024,
      "equationsEnumerated": 1024,
      "dependencyRegistrations": 0,
      "dependencyWriterLookups": 1024,
      "graphRowsVisited": 2048,
      "componentsEvaluated": 1024,
      "componentEntriesVisited": 1024,
      "registersChanged": 0,
      "liveCertificates": 0,
      "flagEquationsBound": 1024,
      "flagReaderEntries": 3072
    }
  },
  "write a leaf no flag reads": {
    "64": {
      "solves": 1,
      "equationEvaluations": 0,
      "equationsEnumerated": 0,
      "dependencyRegistrations": 0,
      "dependencyWriterLookups": 0,
      "graphRowsVisited": 0,
      "componentsEvaluated": 1,
      "componentEntriesVisited": 1,
      "registersChanged": 0,
      "liveCertificates": 0,
      "flagEquationsBound": 0,
      "flagReaderEntries": 0
    },
    "256": {
      "solves": 1,
      "equationEvaluations": 0,
      "equationsEnumerated": 0,
      "dependencyRegistrations": 0,
      "dependencyWriterLookups": 0,
      "graphRowsVisited": 0,
      "componentsEvaluated": 1,
      "componentEntriesVisited": 1,
      "registersChanged": 0,
      "liveCertificates": 0,
      "flagEquationsBound": 0,
      "flagReaderEntries": 0
    },
    "1024": {
      "solves": 1,
      "equationEvaluations": 0,
      "equationsEnumerated": 0,
      "dependencyRegistrations": 0,
      "dependencyWriterLookups": 0,
      "graphRowsVisited": 0,
      "componentsEvaluated": 1,
      "componentEntriesVisited": 1,
      "registersChanged": 0,
      "liveCertificates": 0,
      "flagEquationsBound": 0,
      "flagReaderEntries": 0
    }
  },
  "write a leaf one flag reads": {
    "64": {
      "solves": 1,
      "equationEvaluations": 1,
      "equationsEnumerated": 0,
      "dependencyRegistrations": 0,
      "dependencyWriterLookups": 0,
      "graphRowsVisited": 0,
      "componentsEvaluated": 2,
      "componentEntriesVisited": 2,
      "registersChanged": 0,
      "liveCertificates": 0,
      "flagEquationsBound": 0,
      "flagReaderEntries": 0
    },
    "256": {
      "solves": 1,
      "equationEvaluations": 1,
      "equationsEnumerated": 0,
      "dependencyRegistrations": 0,
      "dependencyWriterLookups": 0,
      "graphRowsVisited": 0,
      "componentsEvaluated": 2,
      "componentEntriesVisited": 2,
      "registersChanged": 0,
      "liveCertificates": 0,
      "flagEquationsBound": 0,
      "flagReaderEntries": 0
    },
    "1024": {
      "solves": 1,
      "equationEvaluations": 1,
      "equationsEnumerated": 0,
      "dependencyRegistrations": 0,
      "dependencyWriterLookups": 0,
      "graphRowsVisited": 0,
      "componentsEvaluated": 2,
      "componentEntriesVisited": 2,
      "registersChanged": 0,
      "liveCertificates": 0,
      "flagEquationsBound": 0,
      "flagReaderEntries": 0
    }
  },
  "context change": {
    "64": {
      "solves": 1,
      "equationEvaluations": 1,
      "equationsEnumerated": 0,
      "dependencyRegistrations": 0,
      "dependencyWriterLookups": 0,
      "graphRowsVisited": 0,
      "componentsEvaluated": 1,
      "componentEntriesVisited": 1,
      "registersChanged": 0,
      "liveCertificates": 0,
      "flagEquationsBound": 0,
      "flagReaderEntries": 0
    },
    "256": {
      "solves": 1,
      "equationEvaluations": 1,
      "equationsEnumerated": 0,
      "dependencyRegistrations": 0,
      "dependencyWriterLookups": 0,
      "graphRowsVisited": 0,
      "componentsEvaluated": 1,
      "componentEntriesVisited": 1,
      "registersChanged": 0,
      "liveCertificates": 0,
      "flagEquationsBound": 0,
      "flagReaderEntries": 0
    },
    "1024": {
      "solves": 1,
      "equationEvaluations": 1,
      "equationsEnumerated": 0,
      "dependencyRegistrations": 0,
      "dependencyWriterLookups": 0,
      "graphRowsVisited": 0,
      "componentsEvaluated": 1,
      "componentEntriesVisited": 1,
      "registersChanged": 0,
      "liveCertificates": 0,
      "flagEquationsBound": 0,
      "flagReaderEntries": 0
    }
  }
};
