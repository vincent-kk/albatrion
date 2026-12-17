// sort-imports-ignore
import './fixtures/generalGraph/observeEquationGraph';

import { beforeEach, expect, it } from 'vitest';

import { createEngine } from '../../../../__tests__/differential-probe/engine/createEngine';
import { runBoundary } from '../../../../__tests__/differential-probe/engine/runBoundary';
import { compileSchema } from '../../../../__tests__/step-reference/compileSchema';
import { createSlot } from '../../../../__tests__/step-reference/createSlot';
import { declarations } from '../../../../__tests__/step-reference/declarations';
import { listFields } from '../../../../__tests__/step-reference/listFields';
import { graphObservation } from './fixtures/generalGraph/graphObservation';
import { repeatedHolders, replay } from './fixtures/equationGraph.setup';

beforeEach(() => {
  Object.assign(graphObservation, {
    solves: 0,
    discoveryRestarts: 0,
    layouts: 0,
    selfEdges: 0,
    repeatedBindings: 0,
    failure: undefined,
    inspect: undefined,
    inspectIndex: undefined,
    reverseRegistration: false,
  });
});

it('preserves every binding when recursive holders are replaced', () => {
  const observed: boolean[] = [];
  graphObservation.inspect = (equations) => {
    observed.push(
      equations.some(
        ({ rule }) => 'pointer' in rule && rule.pointer === '/tree/next/own',
      ),
    );
  };
  replay(repeatedHolders);
  expect(observed.length).toBeGreaterThan(1);
  expect(observed.every(Boolean)).toBe(true);
});

it('preserves the order of tied declarations at different positions', () => {
  const positions: string[][] = [];
  graphObservation.inspect = (equations) => {
    positions.push(
      equations.flatMap(({ rule }) =>
        'pointer' in rule &&
        rule.pointer.startsWith('/rows/') &&
        rule.pointer !== '/rows/0'
          ? [rule.pointer]
          : [],
      ),
    );
  };
  replay(repeatedHolders);
  expect(positions).toContainEqual(['/rows/1', '/rows/2', '/rows/3']);
  expect(positions.at(-1)).toEqual(['/rows/1', '/rows/2']);
});

it('expands auxiliary-only edges in the direction of the reference declaration pairs', () => {
  const schema = {
    type: 'object',
    properties: {
      parent: {
        type: 'object',
        controls: { derived: '({ child: 2 })' },
        properties: {
          child: { type: 'number', controls: { derived: '3' } },
        },
      },
      independent: { type: 'number', controls: { derived: '4' } },
    },
  };
  const template = compileSchema(schema);
  let next = 0;
  const fields = listFields(
    template,
    createSlot(template, () => next++, new Map()),
  );
  const rules = declarations(fields);
  const expected = rules.flatMap((reader) =>
    rules.flatMap((writer) => {
      for (
        let ancestor = reader.field.parent;
        ancestor;
        ancestor = ancestor.parent
      )
        if (ancestor === writer.field)
          return [[reader.field.path, writer.field.path]];
      return [];
    }),
  );
  expect(expected).toEqual([['/parent/child', '/parent']]);
  expect(rules.every(({ reads }) => reads.length === 0)).toBe(true);
  graphObservation.inspect = (equations, edges) => {
    const addresses = equations.map(({ rule }) =>
      'pointer' in rule ? rule.pointer : rule.host,
    );
    expect(
      edges.flatMap((writers, reader) =>
        writers.map((writer) => [addresses[reader], addresses[writer]]),
      ),
    ).toEqual(expected);
  };
  replay({ name: 'derived container inheritance', schema, data: {} });
  expect(graphObservation.layouts).toBeGreaterThan(0);
});

it('indexes a strategy influence on a child gate that only reads context', () => {
  const schema = {
    type: 'object',
    properties: {
      p: {
        type: 'object',
        properties: {
          x: { type: 'number', controls: { active: '@.enabled' } },
        },
        allOf: [
          { controls: { active: '@.close' }, options: { terminal: true } },
        ],
      },
    },
  };
  const template = compileSchema(schema);
  let next = 0;
  const fields = listFields(
    template,
    createSlot(template, () => next++, new Map()),
  );
  const rules = declarations(fields);
  const expected = rules.flatMap((reader) =>
    rules.flatMap((writer) => {
      if (reader.kind !== 'gate' || writer.kind !== 'gate') return [];
      const target = reader.branches[0][0]?.field;
      for (let ancestor = target?.parent; ancestor; ancestor = ancestor.parent)
        if (
          writer.branches.some((branch) =>
            branch.some(
              ({ field, facets }) =>
                field === ancestor && facets.strategyStatement !== undefined,
            ),
          )
        )
          return [[reader.field.path, writer.field.path]];
      return [];
    }),
  );
  expect(expected).toEqual([['/p/x', '/p']]);
  let hasBoth = false;
  graphObservation.inspect = (equations, edges) => {
    const hosts = equations.map(({ rule }) =>
      'host' in rule ? rule.host : rule.pointer,
    );
    if (!hosts.includes('/p/x')) return;
    hasBoth = true;
    expect(
      edges.flatMap((writers, reader) =>
        writers.map((writer) => [hosts[reader], hosts[writer]]),
      ),
    ).toEqual(expected);
  };
  replay({
    name: 'context-only gates and a strategy ancestor',
    schema,
    data: { p: { x: 1 } },
    context: { enabled: true, close: false },
    operations: [
      { kind: 'context', value: { enabled: true, close: true } },
      { kind: 'context', value: { enabled: true, close: false } },
    ],
  });
  expect(hasBoth).toBe(true);
});

it('returns to the same incidence count after repeated positional insertions and retirements', () => {
  const data = { rows: [1, 2, 3] };
  const engine = createEngine({
    name: 'trimmed array with repeated formula occurrences',
    schema: {
      type: 'object',
      properties: {
        rows: {
          type: 'array',
          options: { omitTrailingEmpty: true },
          items: { type: 'number', controls: { derived: '../0 ?? 1' } },
        },
      },
    },
    data,
  });
  const counts: number[] = [];
  graphObservation.inspectIndex = (index) => {
    let entries =
      index.publishedPointers.length +
      index.rawPointers.length +
      index.inheritedPointers.length +
      index.initialPointers.length +
      index.strategyPointers.length;
    for (const buckets of [
      index.published,
      index.raw,
      index.inherited,
      index.defaults,
      index.initial,
      index.strategy,
      index.admission,
      index.suffixes,
    ]) {
      entries += buckets.size;
      for (const readers of buckets.values()) entries += readers.length;
    }
    counts.push(entries);
  };
  runBoundary(engine, { kind: 'load', value: data }, true, undefined);
  // The first caller write releases the mount's initial-source protection.
  runBoundary(engine, { path: '/rows', value: [3, 2, 1] }, false, undefined);
  const initial = counts.at(-1);
  expect(initial).toBeGreaterThan(0);
  let inserted: number | undefined;
  for (let cycle = 0; cycle < 24; cycle++) {
    runBoundary(
      engine,
      { kind: 'insert', path: '/rows', index: 0, value: cycle + 10 },
      false,
      undefined,
    );
    inserted = counts.at(-1);
    expect(inserted).toBeGreaterThan(initial ?? 0);
    runBoundary(
      engine,
      { kind: 'remove', path: '/rows', index: 0 },
      false,
      undefined,
    );
    expect(counts.at(-1)).toBe(initial);
  }
  if (graphObservation.failure) throw graphObservation.failure;
  console.info(
    'Index entries at steady, inserted, and retired sizes:',
    initial,
    inserted,
    counts.at(-1),
  );
});

it('rebinds load-dependent readers when protection ends on the same shape', () => {
  const data = { probe: 0, result: 1 };
  const engine = createEngine({
    name: 'stable gated default after load',
    schema: {
      type: 'object',
      properties: {
        probe: { type: 'number' },
        result: {
          type: 'number',
          controls: { derived: '1' },
          allOf: [{ controls: { active: '@.on' }, default: 2 }],
        },
      },
    },
    context: { on: false },
    data,
  });
  const protectedReadings: boolean[] = [];
  graphObservation.inspectIndex = (index) => {
    protectedReadings.push(index.defaults.has('/result'));
  };
  runBoundary(engine, { kind: 'load', value: data }, true, undefined);
  expect(protectedReadings).toContain(true);
  runBoundary(engine, { path: '/probe', value: 1 }, false, undefined);
  if (graphObservation.failure) throw graphObservation.failure;
  expect(protectedReadings.at(-1)).toBe(false);
});

it('reads an exact raw target through an ancestor writer and excludes its descendant writer', () => {
  const schema = {
    type: 'object',
    properties: {
      p: {
        type: 'object',
        controls: { derived: '({ x: { leaf: 1 } })' },
        properties: {
          x: {
            type: ['object', 'string'],
            properties: {
              leaf: { type: 'number', controls: { derived: '2' } },
            },
          },
        },
        allOf: [
          {
            controls: { active: 'typeof ./x === "object"' },
            properties: { x: { type: 'object' } },
          },
        ],
      },
    },
  };
  let witnesses = 0;
  graphObservation.inspect = (equations, edges) => {
    const raw = equations.findIndex(
      ({ rule }) => 'rawTarget' in rule && rule.rawTarget === '/p/x',
    );
    const ancestor = equations.findIndex(
      ({ rule }) => 'pointer' in rule && rule.pointer === '/p',
    );
    const descendant = equations.findIndex(
      ({ rule }) => 'pointer' in rule && rule.pointer === '/p/x/leaf',
    );
    if (raw < 0 || ancestor < 0 || descendant < 0) return;
    expect(edges[raw]).toContain(ancestor);
    expect(edges[raw]).not.toContain(descendant);
    witnesses++;
  };
  replay({
    name: 'raw selector nested in a derived object',
    schema,
    data: { p: { x: { leaf: 3 } } },
  });
  expect(witnesses).toBeGreaterThan(0);
});
