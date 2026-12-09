import { expect, it } from 'vitest';

import { step } from '../../../__tests__/step-reference/step';
import { solve } from '../solve';
import { makeSolveInput } from './makeSolveInput';

it('reads trailing omissions from the root while keeping local array values', () => {
  const schema = {
    type: 'object',
    properties: {
      cells: {
        type: 'array',
        items: { type: 'string' },
        options: { omitTrailingEmpty: true },
      },
      witness: {
        type: 'boolean',
        controls: { active: '../cells/1 === undefined' },
      },
    },
  };
  const source = { cells: ['A', ''], witness: true };
  const actual = solve(makeSolveInput(schema, source));
  const reference = step(schema, undefined, { kind: 'load', value: source });
  expect(actual.kind).toBe('solved');
  if (actual.kind !== 'solved') throw new Error('Expected a complete solution');
  expect(actual.view.output).toEqual(reference.readings.get('')?.output);
  for (const field of actual.view.fields.values())
    expect(field).toMatchObject({
      value: reference.readings.get(field.context.dataPath)?.value,
      output: reference.readings.get(field.context.dataPath)?.output,
    });
});

it('keeps the virtual tuple local even when a source uses the virtual name', () => {
  const schema = {
    type: 'object',
    properties: {
      left: { type: 'string' },
      right: { type: 'string', controls: { active: false } },
      witness: {
        type: 'boolean',
        controls: { active: '../pair === undefined' },
      },
    },
    options: { virtual: { pair: { fields: ['left', 'right'] } } },
  };
  const source = { left: '', right: 'hidden', pair: ['extra'], witness: true };
  const actual = solve(makeSolveInput(schema, source));
  const reference = step(schema, undefined, { kind: 'load', value: source });
  expect(actual.kind).toBe('solved');
  if (actual.kind !== 'solved') throw new Error('Expected a complete solution');
  expect(actual.view.output).toEqual(reference.readings.get('')?.output);
  const pair = [...actual.view.fields.values()].find(
    ({ context }) => context.dataPath === '/pair',
  );
  expect(pair).toMatchObject({
    value: reference.readings.get('/pair')?.value,
    output: undefined,
  });
});

it('marks the reading of an address with object and array alternatives as a split layout', () => {
  const schema = {
    type: 'object',
    properties: { flag: { type: 'boolean' }, plain: { type: 'array', items: { type: 'string' } } },
    allOf: [
      {
        controls: { active: './flag' },
        properties: { v: { type: 'object', properties: { x: { type: 'string' } } } },
      },
      {
        controls: { active: '!./flag' },
        properties: { v: { type: 'array', items: { type: 'string' } } },
      },
    ],
  };
  const actual = solve(makeSolveInput(schema, { flag: false, plain: ['p'], v: ['a'] }));
  if (actual.kind !== 'solved') throw new Error('Expected a complete solution');
  const byPath = new Map(
    [...actual.view.fields.values()].map((field) => [field.context.dataPath, field]),
  );
  expect(byPath.get('/v')?.hasSplitLayout).toBe(true);
  expect(byPath.get('/plain')?.hasSplitLayout).toBeUndefined();
  expect(byPath.get('/flag')?.hasSplitLayout).toBeUndefined();
});
