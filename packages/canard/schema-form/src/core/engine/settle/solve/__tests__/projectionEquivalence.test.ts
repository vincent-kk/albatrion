// sort-imports-ignore
import './fixtures/generalProjection/observeProjection';

import { expect, it } from 'vitest';

import { generateCorpus } from '../../../__tests__/differential-probe/corpus/generateCorpus';
import { settlementForms } from '../../../__tests__/differential-probe/corpus/settlementForms';
import { createEngine } from '../../../__tests__/differential-probe/engine/createEngine';
import { runBoundary } from '../../../__tests__/differential-probe/engine/runBoundary';
import type {
  Action,
  ProbeForm,
} from '../../../__tests__/differential-probe/types';
import type { ProjectedField } from '../types/projectedField';
import { ensureProjectionRecipes } from '../utils/projection/recipes/ensureProjectionRecipes';
import { projectionObservation } from './fixtures/generalProjection/projectionObservation';
import { recordProjection } from './fixtures/generalProjection/recordProjection';
import { shapeCoverage } from './fixtures/generalSchedule/shapeCoverage';
import { gateCallForms } from './fixtures/generalSchedule/gateCallForms';

/** Repeated positional holders and deferred children in a fixed layout. */
const recursiveHolders: ProbeForm = {
  name: 'recursive holders with formulas at repeated positions',
  schema: {
    type: 'object',
    properties: {
      tree: { $ref: '#/$defs/branch' },
    },
    $defs: {
      branch: {
        type: 'object',
        properties: {
          seed: { type: 'number' },
          own: { type: 'number', controls: { derived: '../seed + 1' } },
          children: { type: 'array', items: { $ref: '#/$defs/branch' } },
        },
      },
    },
  },
  data: { tree: { seed: 1, children: [{ seed: 2 }, { seed: 3 }] } },
  operations: [
    { path: '/tree/children/1/seed', value: 4 },
    { kind: 'insert', path: '/tree/children', index: 0, value: { seed: 5 } },
    { kind: 'remove', path: '/tree/children', index: 0 },
    { path: '/tree', value: { seed: 6 } },
  ],
};

/** Selection can change direct metadata without changing the published value. */
const facetChange: ProbeForm = {
  name: 'a conditional facet changes while its output stays equal',
  schema: {
    type: 'object',
    properties: {
      on: { type: 'boolean' },
      value: {
        type: 'number',
        allOf: [{ minimum: 1, controls: { active: '../on' } }],
      },
      reader: { type: 'number', controls: { derived: '../value + 1' } },
    },
  },
  data: { on: false, value: 2 },
  operations: [
    { path: '/on', value: true },
    { path: '/on', value: false },
  ],
};

/** A derived extent grows before its item gates and shrink leaves bound inactive positions. */
const extentAndDeactivation: ProbeForm = {
  name: 'growing and shrinking extent with a kept inactive contribution',
  schema: {
    type: 'object',
    properties: {
      size: { type: 'number' },
      on: { type: 'boolean' },
      list: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            value: { type: 'number', controls: { active: '/on' } },
          },
        },
        controls: {
          derived: 'Array.from({ length: ../size }, () => ({ value: 3 }))',
        },
      },
      reader: { type: 'number', controls: { derived: '../list.length' } },
    },
  },
  data: { size: 1, on: true, list: [{ value: 1 }] },
  operations: [
    { path: '/size', value: 3 },
    { path: '/on', value: false },
    { path: '/size', value: 0 },
    { path: '/on', value: true },
  ],
};

/**
 * Read an isolated mount and its operations through one projection implementation.
 * @param form - Authored field shape and ordered writes
 * @param frozen - Whether to use the frozen whole-root algorithm
 * @param observation - Read during equations, at completion only, or only at public boundaries
 * @param inspect - An optional observer at the same projection boundaries
 * @param reverse - Reverse only the independent components
 * @returns Intermediate projected metadata and final published outputs
 */
function replay(
  form: ProbeForm,
  frozen: boolean,
  observation: 'early' | 'late' | 'public' = 'early',
  inspect?: (label: string, root: ProjectedField) => void,
  reverse = false,
) {
  Object.assign(projectionObservation, {
    frozen,
    observesEveryCursor: observation === 'early',
    reverse,
    solves: 0,
    readings: [],
    identities: new Map(),
    read: observation === 'early'
      ? (label: string, root: ProjectedField) => {
          recordProjection(label, root);
          inspect?.(label, root);
        }
      : undefined,
  });
  if (observation === 'late')
    projectionObservation.read = (label, root) => {
      if (label === 'complete layout') recordProjection(label, root);
    };
  try {
    const engine = createEngine(form, !('withoutValidator' in form && form.withoutValidator));
    const root = engine.root;
    const boundaries = [];
    for (const operation of [
      { kind: 'load', value: form.data } as const,
      ...(form.operations ?? []),
    ]) {
      const boundary = runBoundary(
        engine,
        operation,
        boundaries.length === 0,
        root.outputValue,
      );
      boundaries.push([
        root.outputValue,
        boundary.intermediate,
        boundary.reportMembers.map((reports) =>
          reports.map(({ code }) => code),
        ),
      ]);
    }
    return {
      solves: projectionObservation.solves,
      readings: projectionObservation.readings,
      boundaries,
    };
  } finally {
    projectionObservation.read = undefined;
    projectionObservation.observesEveryCursor = false;
    projectionObservation.reverse = false;
  }
}

it.each([false, true])('matches general projection at every equation read in the generated and recursive corpus in reverse order %s', (reverse) => {
  const forms = [
    ...generateCorpus(true),
    recursiveHolders,
    ...shapeCoverage.map(({ form }) => form),
    ...gateCallForms,
  ];
  let solves = 0;
  let reads = 0;
  for (const form of forms) {
    const general = replay(form, true, 'early', undefined, reverse);
    const actual = replay(form, false, 'early', undefined, reverse);
    expect(actual, form.name).toEqual(general);
    expect(replay(form, false, 'late', undefined, reverse), form.name + ' sparse completion').toEqual(
      replay(form, true, 'late', undefined, reverse),
    );
    solves += actual.solves;
    reads += actual.readings.length;
  }
  expect(solves).toBeGreaterThan(forms.length);
  expect(reads).toBeGreaterThan(solves);
  console.info(
    'Projection corpus:',
    forms.length,
    'forms,',
    solves,
    'Solves,',
    reads,
    'reads',
  );
});

it('matches facet changes without an output change at early, late and public reads', () => {
  const general = replay(facetChange, true);
  expect(replay(facetChange, false)).toEqual(general);
  expect(replay(facetChange, false, 'public').boundaries).toEqual(
    general.boundaries,
  );
  expect(replay(facetChange, false, 'late')).toEqual(
    replay(facetChange, true, 'late'),
  );
  expect(general.boundaries[1][0]).toMatchObject({ value: 2 });
});

it('matches changed extents and contributions after conditional deactivation', () => {
  const general = replay(extentAndDeactivation, true);
  expect(replay(extentAndDeactivation, false)).toEqual(general);
  expect(general.boundaries[1][0]).toMatchObject({
    list: [{ value: 3 }, { value: 3 }, { value: 3 }],
  });
  expect(general.boundaries[2][0]).toMatchObject({ list: [{}, {}, {}] });
});

it('preserves fresh trimmed sibling identities at each observed version', () => {
  const form = settlementForms(1).find(({ name }) => name === 'trimmed-condition');
  if (!form) throw new Error('Expected the trimmed projection witness');
  const observe = (frozen: boolean) => {
    const identities: (number | undefined)[] = [];
    const result = replay(form, frozen, 'early', (_label, root) => {
      const field = root.children.find(({ pointer }) => pointer === '/list');
      if (Array.isArray(field?.output))
        identities.push(projectionObservation.identities.get(field.output));
    });
    return { result, identities };
  };
  const frozen = observe(true);
  expect(frozen.identities).toEqual([12, 20, 24]);
  expect(observe(false)).toEqual(frozen);
});

it('gives an observer the root version after the preceding register write', () => {
  const form: ProbeForm = {
    name: 'an observed root follows two dependent formula writes',
    schema: {
      type: 'object',
      properties: {
        seed: { type: 'number' },
        first: { type: 'number', controls: { derived: '../seed + 1' } },
        last: { type: 'number', controls: { derived: '../first + 1' } },
      },
    },
    data: { seed: 0, first: 1, last: 2 },
    operations: [{ path: '/seed', value: 2 }],
  };
  const observe = (frozen: boolean) => {
    const seen: unknown[] = [];
    replay(form, frozen, 'early', (label, root) => {
      if (!label.includes('/properties/last/controls/derived')) return;
      const output = root.output;
      expect(root.output).toBe(output);
      seen.push(output);
    });
    return seen;
  };
  const frozen = observe(true);
  expect(frozen.at(-1)).toEqual({ seed: 2, first: 3, last: 2 });
  expect(observe(false)).toEqual(frozen);
});

it('gives the second handler private containers after the first mutates its readings', () => {
  /** Mutations and subsequent reads are observed outside this isolated mount. */
  const replayHandlers = (frozen: boolean) => {
    const calls: unknown[] = [];
    const form: ProbeForm = {
      name: 'adjacent handlers read one solved output',
      schema: {
        type: 'object',
        properties: {
          source: { type: 'number' },
          first: {
            type: 'object',
            properties: {
              value: { type: 'number', controls: { derived: '/source' } },
            },
            controls: {
              injectTo(
                value: unknown,
                context: { parentValue: object; rootValue: object },
              ) {
                if (typeof value !== 'object' || value === null)
                  throw new Error('Expected the first handler object');
                calls.push('first');
                Reflect.set(value, 'value', -1);
                Reflect.set(context.parentValue, 'added', -2);
                Reflect.set(context.rootValue, 'added', -3);
              },
            },
          },
          second: {
            type: 'object',
            properties: {
              value: { type: 'number', controls: { derived: '/source' } },
            },
            controls: {
              injectTo(
                value: unknown,
                context: { parentValue: unknown; rootValue: unknown },
              ) {
                calls.push([
                  'second',
                  value,
                  context.parentValue,
                  context.rootValue,
                ]);
              },
            },
          },
        },
      },
      data: { source: 1, first: { value: 1 }, second: { value: 1 } },
      operations: [{ path: '/source', value: 2 }],
    };
    return { ...replay(form, frozen), calls };
  };
  const general = replayHandlers(true);
  expect(replayHandlers(false)).toEqual(general);
  const complete = { source: 2, first: { value: 2 }, second: { value: 2 } };
  expect(general.calls.slice(-2)).toEqual([
    'first',
    ['second', { value: 2 }, complete, complete],
  ]);
});

it('matches the array extent contributed by an optional derived position', () => {
  const form: ProbeForm = {
    name: 'a missing tuple position supplies the array extent',
    schema: {
      type: 'object',
      properties: {
        on: { type: 'boolean' },
        list: {
          type: 'array',
          prefixItems: [
            { type: 'number', controls: { derived: '/on ? 7 : undefined' } },
          ],
        },
      },
    },
    data: { on: false, list: [] },
    operations: [
      { path: '/on', value: true },
      { path: '/on', value: false },
    ],
  };
  const general = replay(form, true);
  expect(replay(form, false)).toEqual(general);
  expect(general.boundaries[1][0]).toMatchObject({ list: [7] });
});

it('keeps the inactive field reading while removing its output contribution', () => {
  const form: ProbeForm = {
    name: 'an ordinary object child deactivates with a stored source',
    schema: {
      type: 'object',
      properties: {
        on: { type: 'boolean' },
        kept: {
          type: 'number',
          controls: { active: '../on', inactiveValue: 9 },
        },
      },
    },
    data: { on: true, kept: 5 },
    operations: [
      { path: '/on', value: false },
      { path: '/on', value: true },
    ],
  };
  const general = replay(form, true);
  expect(replay(form, false)).toEqual(general);
  expect(general.boundaries[1][0]).toEqual({ on: false });
  expect(general.boundaries[2][0]).toEqual({ on: true, kept: 9 });
});

it('bounds live repair entries across repeated positional replacements', () => {
  const counts: number[] = [];
  let prior: ProjectedField | undefined;
  projectionObservation.inspectLayout = ({ computed, root }) => {
    const recipes = ensureProjectionRecipes(computed);
    if (prior) expect(recipes.has(prior)).toBe(false);
    prior = root;
    const pending = [root];
    let entries = 0;
    for (const field of pending) {
      if (recipes.has(field)) entries++;
      pending.push(...field.children);
    }
    counts.push(entries);
  };
  const operations: Action[] = [];
  for (let cycle = 0; cycle < 24; cycle++) {
    operations.push({
      kind: 'insert',
      path: '/rows',
      index: 0,
      value: { seed: cycle + 3 },
    });
    operations.push({ kind: 'remove', path: '/rows', index: 0 });
  }
  try {
    replay(
      {
        name: 'repair entries follow current array membership',
        schema: {
          type: 'object',
          properties: {
            rows: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  seed: { type: 'number' },
                  total: {
                    type: 'number',
                    controls: { derived: '../seed + 1' },
                  },
                },
              },
            },
          },
        },
        data: { rows: [{ seed: 1 }, { seed: 2 }] },
        operations,
      },
      false,
      'public',
    );
    const [steady, inserted] = counts;
    expect(steady).toBeGreaterThan(0);
    expect(inserted - steady).toBe(3);
    expect(counts).toEqual([
      steady,
      ...Array.from({ length: 24 }, () => [inserted, steady]).flat(),
    ]);
    console.info(
      'Live projection recipes at steady, inserted and retired sizes:',
      steady,
      inserted,
      counts.at(-1),
    );
  } finally {
    projectionObservation.inspectLayout = undefined;
  }
});
