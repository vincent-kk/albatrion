import { expect, it } from 'vitest';

import { step } from '../../../__tests__/step-reference/step';
import type {
  Result,
  Schema,
  Settlement,
} from '../../../__tests__/step-reference/types';
import { blueprint } from '../../../blueprint';
import { compareSettlementReading } from '../../__tests__/fixtures/compareSettlementReading';
import { operationInput } from '../../__tests__/fixtures/operationInput';
import { operation } from '../operation';
import { createSettlementState } from '../utils/state/createSettlementState';

/** Gates of the three item declarations, in authored order. */
const GATES = ['a', 'b', 'c'] as const;

/**
 * Build a form whose `list` declares one item contribution per gate.
 * @param keyword - `items` for every position, `prefixItems` for fixed position 0
 * @param items - Item schema of each gated contribution, in authored order
 * @returns Authored record with the gates `a`, `b`, `c` and the array `list`
 */
function positionForm(
  keyword: 'items' | 'prefixItems',
  items: readonly Schema[],
): Schema {
  return {
    type: 'object',
    properties: {
      a: { type: 'boolean' },
      b: { type: 'boolean' },
      c: { type: 'boolean' },
      list: {
        type: 'array',
        allOf: items.map((item, index) => ({
          controls: { active: '../' + GATES[index] },
          [keyword]: keyword === 'items' ? item : [item],
        })),
      },
    },
  };
}

/**
 * Replay operations on the engine and the reference, comparing every reading after each one.
 * @param schema - Authored form shared by both interpreters
 * @param operations - Load first, then caller operations in order
 */
function compareHistory(schema: Schema, operations: readonly Settlement[]) {
  const state = createSettlementState(blueprint(schema), {
    disableAutomaticWrites: false,
    unsetOnInactive: false,
  });
  let reference: Result | undefined;
  for (const input of operations) {
    reference = step(schema, reference?.state, input);
    compareSettlementReading(
      state,
      operation(state, operationInput(input)),
      reference,
    );
  }
}

it('solves a position whose selected kinds name no fold as one field', () => {
  compareHistory(
    positionForm('prefixItems', [
      { type: ['string', 'number'] },
      { type: ['boolean', 'number'] },
    ]),
    [
      { kind: 'load', value: { a: true, b: true, list: [] } },
      { path: '/list/0', value: 5 },
      { path: '/b', value: false },
      { path: '/b', value: true },
      { path: '/a', value: false },
      { kind: 'reset', path: '' },
    ],
  );
});

it('flags a conflict at a sourceless position whose selected kinds share none', () => {
  compareHistory(
    positionForm('prefixItems', [
      { type: 'string' },
      { type: 'number' },
      { type: 'boolean' },
    ]),
    [
      { kind: 'load', value: { a: false, b: true, c: true, list: [] } },
      { path: '/c', value: false },
      { path: '/list/0', value: 3 },
      { path: '/c', value: true },
      { path: '/b', value: false },
    ],
  );
});

it('takes the settings of every selected declaration that reaches the position', () => {
  compareHistory(
    positionForm('items', [
      { type: ['string', 'number'], controls: { derived: '42' } },
      { type: 'number' },
    ]),
    [
      { kind: 'load', value: { a: true, b: false, list: ['7'] } },
      { path: '/b', value: true },
      { path: '/b', value: false },
      { path: '/a', value: false },
      { path: '/a', value: true },
      { path: '/b', value: true },
      { kind: 'reset', path: '/list' },
      { kind: 'reset', path: '' },
    ],
  );
});

it('enters the fold of the solved kind when its own declaration is off', () => {
  compareHistory(
    positionForm('items', [
      { type: ['string', 'number'], controls: { derived: '42' } },
      { type: ['number', 'boolean'] },
      { type: 'number' },
    ]),
    [
      { kind: 'load', value: { a: true, b: false, c: false, list: ['7'] } },
      { path: '/b', value: true },
      { path: '/a', value: false },
      { path: '/a', value: true },
      { path: '/b', value: false },
    ],
  );
});

it('keeps one reading per position through whole-array writes that shorten and re-extend', () => {
  compareHistory(
    positionForm('items', [{ type: ['string', 'number'] }, { type: 'number' }]),
    [
      { kind: 'load', value: { a: true, b: true, list: ['1', '2'] } },
      { path: '/list', value: ['3'] },
      { path: '/list', value: ['4', '5', '6'] },
      { path: '/b', value: false },
      { path: '/list', value: [] },
      { path: '/list', value: ['7', 8] },
      { path: '/b', value: true },
    ],
  );
});

it('moves a position held by a fold whose own declaration is off under a conflict', () => {
  compareHistory(
    positionForm('items', [
      { type: 'string' },
      { type: 'number' },
      { type: 'boolean' },
    ]),
    [
      { kind: 'load', value: { a: true, b: false, c: false, list: ['text'] } },
      { path: '', value: { a: false, b: true, c: true, list: ['text'] } },
      { kind: 'insert', path: '/list', index: 0, value: 'x' },
      { kind: 'remove', path: '/list', index: 1 },
      { kind: 'insert', path: '/list', index: 1, value: 4 },
      { path: '/c', value: false },
      { kind: 'remove', path: '/list', index: 0 },
    ],
  );
});

it('enters a fold without a retained source with the defaults the reference gives', () => {
  compareHistory(
    positionForm('items', [
      { type: 'string', default: 'd' },
      { type: 'number', default: 5 },
    ]),
    [
      { kind: 'load', value: { a: true, b: false, list: ['s'] } },
      { path: '/b', value: true },
      { path: '/a', value: false },
      { path: '/a', value: true },
      { path: '/b', value: false },
      { kind: 'push', path: '/list', value: 6 },
      { path: '/b', value: true },
      { path: '/a', value: false },
      { kind: 'reset', path: '/list' },
    ],
  );
});

it('publishes one live reading per array position', () => {
  const schema = positionForm('prefixItems', [
    { type: ['string', 'number'] },
    { type: ['boolean', 'number'] },
  ]);
  const state = createSettlementState(blueprint(schema), {
    disableAutomaticWrites: false,
    unsetOnInactive: false,
  });
  const actual = operation(
    state,
    operationInput({ kind: 'load', value: { a: true, b: true, list: [] } }),
  );
  if (actual.kind !== 'settled') throw Error('Expected a completed operation');
  expect(
    [...actual.published.fields.values()]
      .filter(({ context }) => context.dataPath === '/list/0')
      .map(({ types }) => types),
  ).toEqual([['number']]);
});
