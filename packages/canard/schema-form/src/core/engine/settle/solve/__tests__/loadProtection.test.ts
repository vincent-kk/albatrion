import { expect, it } from 'vitest';

import { step } from '../../../__tests__/step-reference/step';
import type { SolveInput } from '../../types/solve';
import { solve } from '../solve';
import { makeSolveInput } from './makeSolveInput';

/**
 * Begin root load protection on the raw source used by the comparison.
 * @param input - First solve input with its original root source
 * @returns The same solve with the supplied source held as a load anchor
 */
const protect = (input: SolveInput): SolveInput => ({
  ...input,
  load: {
    scopes: [[]],
    anchors: [...input.sources.values()].map((source) => ({
      source,
      origin: { kind: 'input' },
    })),
  },
});

it('keeps protected initial values while advancing their formula keys', () => {
  const schema = {
    type: 'object',
    properties: {
      source: { type: 'number' },
      retained: { type: 'number', controls: { derived: '../source + 1' } },
    },
  };
  const value = { source: 2, retained: 9 };
  const result = solve(protect(makeSolveInput(schema, value)));
  const reference = step(schema, undefined, { kind: 'load', value });
  expect(result.kind).toBe('solved');
  if (result.kind !== 'solved') throw new Error('Expected a complete solution');
  expect(result.view.output).toEqual(reference.readings.get('')?.output);
  expect(result.derivedAdvance).toMatchObject([{ key: { inputs: [2] } }]);
  expect(result.derivedAdvance[0]).not.toHaveProperty('value');
});

it('defers an empty derived place to its selected schema default', () => {
  const schema = {
    type: 'object',
    properties: {
      target: { type: 'number', default: 1, controls: { derived: '2' } },
    },
  };
  const result = solve(protect(makeSolveInput(schema, {})));
  const reference = step(schema, undefined, { kind: 'load', value: {} });
  expect(result.kind).toBe('solved');
  if (result.kind !== 'solved') throw new Error('Expected a complete solution');
  expect(result.view.output).toEqual({});
  expect(result.view.defaultPlaces[0]?.value).toBe(
    reference.readings.get('/target')?.value,
  );
  expect(result.evaluations).toEqual([]);
});

it('leaves a loaded array extent in place when its default would only extend it', () => {
  const schema = {
    type: 'object',
    properties: {
      rows: { type: 'array', items: { type: 'number' }, default: [1, 2] },
    },
  };
  const value = { rows: [4] };
  const result = solve(protect(makeSolveInput(schema, value)));
  const reference = step(schema, undefined, { kind: 'load', value });
  expect(result.kind).toBe('solved');
  if (result.kind !== 'solved') throw new Error('Expected a complete solution');
  expect(result.view.output).toEqual(reference.readings.get('')?.output);
  expect(result.view.defaultPlaces).toMatchObject([
    { path: ['rows'], isEffective: false },
  ]);
});

it('marks an uncovered declared property as an effective fill within a protected object', () => {
  const schema = {
    type: 'object',
    properties: {
      box: {
        type: 'object',
        properties: { keep: { type: 'number' }, empty: { type: 'number' } },
        default: { keep: 1, empty: 2, extra: 3 },
      },
    },
  };
  const value = { box: { keep: 4 } };
  const result = solve(protect(makeSolveInput(schema, value)));
  const reference = step(schema, undefined, { kind: 'load', value });
  expect(result.kind).toBe('solved');
  if (result.kind !== 'solved') throw new Error('Expected a complete solution');
  expect(result.view.defaultPlaces).toMatchObject([
    { path: ['box'], isEffective: true },
  ]);
  expect(reference.readings.get('/box')?.output).toEqual({ keep: 4, empty: 2 });
});

it('holds a rejected formula result raw and advances its key during a load', () => {
  const schema = {
    type: 'object',
    properties: { n: { type: 'number', controls: { derived: '"x"' } } },
  } as const;
  const value = { n: 'rejected' };
  const result = solve(protect(makeSolveInput(schema, value)));
  const reference = step(schema, undefined, { kind: 'load', value });
  expect(result.kind).toBe('solved');
  if (result.kind !== 'solved') throw new Error('Expected a complete solution');
  expect(result.view.output).toEqual(reference.readings.get('')?.output);
  expect(result.view.output).toEqual({});
  expect(result.derivedAdvance).toMatchObject([
    { key: { inputs: [] }, value: reference.readings.get('/n')?.keptSource },
  ]);
  expect(result.derivedAdvance[0]?.value).toBe('x');
});
