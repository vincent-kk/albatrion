import { isDeepStrictEqual } from 'node:util';
import { describe, expect, it } from 'vitest';

import {
  captureForm,
  listFormDifferences,
} from '../../../../../__tests__/fixtures/captureForm';
import type { OperationInput } from '../../../../../structures/contract/types/calculator';
import { compileForm } from './fixtures/createEngineState';
import { NUMBER, mount, run } from './fixtures/drawnInputs';

const merge = (value: object): OperationInput => ({
  kind: 'write',
  target: { segments: [] },
  mode: 'merge',
  origin: 'call',
  value,
});
/** `x` and the rows of `rows` hold themselves at `next`, those of `lists` in the list `kids`. A handler of `go` at 1 writes. */
const open = (write: object, initial: object) => {
  const node = {
    type: ['object', 'null'],
    properties: { v: NUMBER, next: { $ref: '#/$defs/node' } },
  };
  const tree = {
    type: ['object', 'null'],
    properties: {
      v: NUMBER,
      kids: { type: 'array', items: { $ref: '#/$defs/tree' } },
    },
  };
  const inject = (value: unknown) => (value === 1 ? write : undefined);
  const compiled = compileForm({
    type: 'object',
    properties: {
      go: { ...NUMBER, controls: { inject } },
      x: { $ref: '#/$defs/node' },
      rows: { type: 'array', items: { $ref: '#/$defs/node' } },
      lists: { type: 'array', items: { $ref: '#/$defs/tree' } },
    },
    $defs: { node, tree },
  } as Parameters<typeof compileForm>[0]);
  const load = { x: null, rows: [], lists: [], ...initial };
  return [mount(compiled, load), mount(compiled, load)] as const;
};

/**
 * The fields below a null that a rule gives show for one step, and there a recursion has no end. The Lean model passes
 * its limit in the same forms (`DECISIONS.md`).
 */
describe('a handler that opens a recursive object which ends in a null', () => {
  it.each<[string, object, object]>([
    ['in the place of a null', { '/x': { v: 1, next: null } }, {}],
    [
      'one level deeper',
      { '/x/next': { v: 2, next: null } },
      { x: { v: 1, next: null } },
    ],
    ['as a new row', { '/rows': [{ v: 1, next: null }] }, {}],
    ['as a new row that is null itself', { '/rows': [null] }, {}],
  ])(
    'passes the structure limit and leaves nothing: %s',
    (_, write, initial) => {
      const [tested, untouched] = open(write, initial);
      const before = captureForm(tested);
      const outcome = run(tested, merge({ go: 1 }));
      expect(outcome).toMatchObject({
        reports: [{ kind: 'budget', cause: 'structureLimit' }],
      });
      expect(listFormDifferences(tested, before, isDeepStrictEqual)).toEqual(
        [],
      );
      for (const input of [{ go: 2 }, { x: { v: 5, next: null } }])
        expect(run(tested, merge(input))).toEqual(run(untouched, merge(input)));
      expect(tested.readings).toEqual(untouched.readings);
    },
  );
});

/** Every output is the answer of the Lean model. */
describe('a recursive object which ends in a null settles', () => {
  it.each<[string, object]>([
    ['in the place of a null', { x: { v: 1, next: null } }],
    ['as a new row', { rows: [{ v: 1, next: null }] }],
    ['as a new row that is null itself', { rows: [null] }],
  ])('when the caller writes it %s', (_, value) => {
    const [form] = open({}, {});
    run(form, merge(value));
    expect(form.readings.get(0)?.output).toMatchObject(value);
  });
  it.each<[string, object, object, object]>([
    [
      'gives a null where one stood',
      { '/x/next': null },
      { x: { v: 1, next: null } },
      { x: { v: 1, next: null } },
    ],
    [
      'takes the whole object away with a null',
      { '/x': null },
      { x: { v: 1, next: { v: 2, next: null } } },
      { x: null },
    ],
    [
      'goes through a list',
      { '/lists': [{ v: 1, kids: [null, { v: 2 }] }] },
      {},
      { lists: [{ v: 1, kids: [null, { v: 2 }] }] },
    ],
  ])('when a handler %s', (_, write, initial, output) => {
    const [form] = open(write, initial);
    expect(run(form, merge({ go: 1 }))).toMatchObject({ kind: 'settled' });
    expect(form.readings.get(0)?.output).toMatchObject(output);
  });
});
