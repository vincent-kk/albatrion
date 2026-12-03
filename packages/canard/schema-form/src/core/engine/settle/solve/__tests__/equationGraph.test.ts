import { beforeEach, expect, it } from 'vitest';

import { generateCorpus } from '../../../__tests__/differential-probe/corpus/generateCorpus';
import { createEngine } from '../../../__tests__/differential-probe/engine/createEngine';
import { runBoundary } from '../../../__tests__/differential-probe/engine/runBoundary';
import type { ProbeForm } from '../../../__tests__/differential-probe/types';
import { compileSchema } from '../../../__tests__/step-reference/compileSchema';
import { createSlot } from '../../../__tests__/step-reference/createSlot';
import { declarations } from '../../../__tests__/step-reference/declarations';
import { listFields } from '../../../__tests__/step-reference/listFields';
import { graphObservation } from './fixtures/generalGraph/graphObservation';
import './fixtures/generalGraph/observeEquationGraph';

/** Recursive and array holders bind the same authored formula at different positions. */
const repeatedHolders: ProbeForm = {
  name: 'recursive holders with tied declaration ranks',
  schema: {
    type: 'object',
    properties: {
      tree: { $ref: '#/$defs/branch' },
      rows: {
        type: 'array',
        options: { omitTrailingEmpty: true },
        prefixItems: [{ type: 'number', controls: { derived: '../2 ?? 0' } }],
        items: { type: 'number', controls: { derived: '../0 ?? 0' } },
      },
    },
    $defs: {
      branch: {
        type: 'object',
        properties: {
          seed: { type: 'number' },
          own: { type: 'number', controls: { derived: './ ?? ../seed' } },
          next: { $ref: '#/$defs/branch' },
        },
      },
    },
  },
  data: { tree: { seed: 1, next: { seed: 2 } }, rows: [0, 1, 2] },
  operations: [
    { kind: 'insert', path: '/rows', index: 1, value: 3 },
    { kind: 'remove', path: '/rows', index: 2 },
    { path: '/tree/next/seed', value: 5 },
    { path: '/tree', value: { seed: 8 } },
    { path: '/tree', value: { seed: 3, next: { seed: 4 } } },
  ],
};

/** A fixed loop drives a later layout containing another formula occurrence. */
const growingLoop: ProbeForm = {
  name: 'derived array discovery beside a loop',
  schema: {
    type: 'object',
    properties: {
      limit: { type: 'number' },
      a: {
        type: 'number',
        controls: { derived: 'Math.min((../b ?? 0) + 1, ../limit)' },
      },
      b: { type: 'number', controls: { derived: '../a ?? 0' } },
      list: {
        type: 'array',
        items: { type: 'number', controls: { derived: '../../a' } },
        controls: { derived: '../limit > 1 ? [7] : []' },
      },
    },
  },
  data: { limit: 1, a: 1, b: 1, list: [] },
  operations: [
    { path: '/limit', value: 2 },
    { path: '/limit', value: 1 },
  ],
};

beforeEach(() => {
  Object.assign(graphObservation, {
    solves: 0,
    discoveryRestarts: 0,
    layouts: 0,
    selfEdges: 0,
    repeatedBindings: 0,
    failure: undefined,
    inspect: undefined,
  });
});

/**
 * Exercise every member of a public operation history.
 * @param form - Authored input and ordered operations for a fresh root
 */
function replay(form: ProbeForm): void {
  const engine = createEngine(form);
  runBoundary(engine, { kind: 'load', value: form.data }, true, undefined);
  for (const operation of form.operations ?? [])
    runBoundary(engine, operation, false, engine.root.outputValue);
  if (graphObservation.failure) throw graphObservation.failure;
}

it('matches ordered bindings, direct edges and condensation throughout Solve histories', () => {
  const forms = [...generateCorpus(false), repeatedHolders, growingLoop];
  for (const form of forms) replay(form);
  expect(graphObservation.solves).toBeGreaterThan(forms.length);
  expect(graphObservation.discoveryRestarts).toBeGreaterThan(0);
  expect(graphObservation.selfEdges).toBeGreaterThan(0);
  expect(graphObservation.repeatedBindings).toBeGreaterThan(0);
  console.info(
    'Graph corpus:',
    forms.length,
    'forms,',
    graphObservation.solves,
    'Solves,',
    graphObservation.layouts,
    'layouts',
  );
});

it('preserves every binding when recursive holders are replaced', () => {
  replay(repeatedHolders);
  expect(graphObservation.repeatedBindings).toBeGreaterThan(0);
});

it('preserves the order of tied declarations at different positions', () => {
  replay(repeatedHolders);
  expect(graphObservation.repeatedBindings).toBeGreaterThan(0);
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
