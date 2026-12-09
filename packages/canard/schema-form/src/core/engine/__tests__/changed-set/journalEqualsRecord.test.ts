// Design 4 section 4 slice 5: a Solve returns the journal of the occurrences it computed. In every
// solved Solve of corpus K the journal's computed part equals the probe's record of computed
// occurrences with a reopened container counted as computed, its register part equals the targets
// of the registers the probe saw judged changed, and its directory part equals the entered,
// departed and moved lifetimes read from the predecessor view and the solved view.
import { describe, expect, it, vi } from 'vitest';

import { createFlatSchema } from '../scale-table/fixtures/scenarios/createFlatSchema';
import { createFlatValue } from '../scale-table/fixtures/scenarios/createFlatValue';
import { createCorpus } from './fixtures/corpus/createCorpus';
import { mountForm } from './fixtures/corpus/mountForm';
import { requireAt } from './fixtures/corpus/writeAt';
import {
  type JournalRecordObservation,
  observeJournalRecord,
} from './fixtures/journal/observeJournalRecord';
import { disarmEngineProbe, engineProbe } from './fixtures/probe/engineProbe';

// Hoisted above every import, so the engine mocks install before any engine module loads.
await vi.hoisted(() => import('./fixtures/probe/installEngineProbe'));

/** Pointers the probe recorded in each layout of the running Solve, for the abandoned-layout scene. */
const layouts = vi.hoisted(() => ({ bound: [] as string[][] }));

vi.mock(
  '../../settle/solve/utils/graph/settleLayout',
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import('../../settle/solve/utils/graph/settleLayout')
      >();
    const settleLayout: typeof actual.settleLayout = (...args) => {
      const before = engineProbe.computed?.size ?? 0;
      try {
        return actual.settleLayout(...args);
      } finally {
        layouts.bound.push(
          [...(engineProbe.computed ?? [])]
            .slice(before)
            .map(({ pointer }) => pointer),
        );
      }
    };
    return { ...actual, settleLayout };
  },
);

const corpus = createCorpus();
const observations: JournalRecordObservation[] = [];

describe('the journal equals the probe record in every solved Solve', () => {
  for (const scene of corpus)
    it(`journals exactly the computed occurrences and directory changes in ${scene.name}`, async () => {
      const observed = await observeJournalRecord(scene);
      observations.push(observed);
      expect(observed.computedMismatches).toEqual([]);
      expect(observed.directoryMismatches).toEqual([]);
      expect(observed.registerMismatches).toEqual([]);
      expect(observed.solves).toBeGreaterThan(0);
    });
});

// The register judge is not vacuous: corpus K changes registers in solved Solves. D140: a changed
// flag result names its fields as a register change, six more than before flags were equations.
it('compares the changed register targets of corpus K', () => {
  expect(observations).toHaveLength(corpus.length);
  expect(
    observations.reduce((sum, observed) => sum + observed.registerTargets, 0),
  ).toBe(446);
});

it('compares every solved Solve of corpus K', () => {
  expect(observations).toHaveLength(corpus.length);
  const total = (key: 'solves' | 'recorded' | 'directorySolves') =>
    observations.reduce((sum, observed) => sum + observed[key], 0);
  expect({
    solves: total('solves'),
    recorded: total('recorded'),
    directorySolves: total('directorySolves'),
  }).toEqual({ solves: 250, recorded: 3_885, directorySolves: 207 });
});

// The journal is a union over every layout of a Solve. A discovery restart (an array admits an item
// beside held formulas) abandons the first layout; what the abandoned layout computed stays in
// both the journal and the probe's record, which also unions every binding of the Solve.
it('journals the occurrences of an abandoned discovery layout as the probe records them', () => {
  const size = 4;
  const solves: {
    bound: string[][];
    recorded: string[];
    journalled: string[];
    published: string[];
  }[] = [];
  engineProbe.isContainerRowComputed = true;
  engineProbe.onSolveStart = () => {
    layouts.bound = [];
  };
  engineProbe.onSolve = ({ result, computed }) => {
    if (result.kind !== 'solved') return;
    const { fields } = result.view;
    solves.push({
      bound: layouts.bound,
      recorded: [...computed].sort(),
      journalled: [...(result.journal?.computed ?? [])].sort(),
      published: [...fields.keys()]
        .map((instance) => fields.get(instance)?.context.dataPath ?? '')
        .sort(),
    });
  };
  try {
    const root = mountForm(
      createFlatSchema(
        size,
        { type: 'number', controls: { derived: './ ?? 0' } },
        {
          grow: { type: 'boolean' },
          items: {
            type: 'array',
            items: { type: 'number' },
            controls: { derived: '../grow ? [7] : []' },
          },
        },
      ),
      { grow: false, items: [], ...createFlatValue(size, 0) },
    );
    solves.length = 0;
    requireAt(root, '/grow').setValue(true);
    expect(requireAt(root, '/items').value).toEqual([7]);
  } finally {
    disarmEngineProbe();
  }
  expect(solves).toHaveLength(1);
  for (const { recorded, journalled } of solves) expect(journalled).toEqual(recorded);
  expect(
    solves.map(({ bound, journalled, published }) => ({
      boundPerLayout: bound.map((pointers) => [...new Set(pointers)].sort()),
      journalled,
      onlyInAbandonedLayouts: journalled.filter(
        (pointer) => !bound.at(-1)!.includes(pointer),
      ),
      unpublished: journalled.filter((pointer) => !published.includes(pointer)),
    })),
  ).toEqual([
    {
      boundPerLayout: [
        ['', '/grow', '/items', '/v0', '/v1', '/v2', '/v3'],
        ['', '/grow', '/items', '/items/0', '/v0', '/v1', '/v2', '/v3'],
      ],
      journalled: ['', '/grow', '/items', '/items/0', '/v0', '/v1', '/v2', '/v3'],
      // Here the abandoned layout bound nothing the final layout did not bind again.
      onlyInAbandonedLayouts: [],
      unpublished: [],
    },
  ]);
});
