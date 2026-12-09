import { it } from 'vitest';

import { step } from '../../../__tests__/step-reference/step';
import type {
  Settlement,
  State,
} from '../../../__tests__/step-reference/types';
import { blueprint } from '../../../blueprint';
import { compareSettlementReading } from '../../__tests__/fixtures/compareSettlementReading';
import { operationInput } from '../../__tests__/fixtures/operationInput';
import { operation as settle } from '../operation';
import { createSettlementState } from '../utils/state/createSettlementState';
import { compareBranchUnionSequence } from './fixtures/compareBranchUnionSequence';

it.each([
  { type: 'object', label: 'object' },
  { type: ['object', 'string'], label: 'object-valued union' },
] as const)('merges nested extras in a split-stored $label', ({ type }) => {
  compareBranchUnionSequence(
    {
      type: 'object',
      properties: {
        o: { type, properties: { a: { type: 'string' } } },
      },
    },
    [
      { kind: 'load', value: { o: { a: '1', x: { p: 1 } } } },
      { path: '/o', value: { x: { q: 2 } }, merge: true },
    ],
    { value: { o: { a: '1', x: { p: 1, q: 2 } } } },
  );
});

it.each([
  { layout: {}, label: 'whole' },
  { layout: { properties: { old: { type: 'number' } } }, label: 'split' },
] as const)(
  'removes an undefined own key from a $label object merge',
  ({ layout }) => {
    compareBranchUnionSequence(
      { type: ['object', 'string'], ...layout },
      [
        { kind: 'load', value: { old: 1, k: 'v' } },
        { path: '', value: { k: undefined }, merge: true },
      ],
      { value: { old: 1 } },
    );
  },
);

it.each([
  {
    title: 'keeps omitted keys in a root object-valued union',
    schema: { type: ['object', 'string'] },
    operations: [
      { kind: 'load', value: {} },
      { path: '', value: { old: 1 } },
      { path: '', value: { next: 2 }, merge: true },
    ],
  },
  {
    title:
      'keeps omitted keys in an object-valued union named by a parent merge',
    schema: {
      type: 'object',
      properties: { union: { type: ['object', 'string'] } },
    },
    operations: [
      { kind: 'load', value: { union: {} } },
      { path: '/union', value: { old: 1 } },
      { path: '', value: { union: { next: 2 } }, merge: true },
    ],
  },
  {
    title: 'replaces an array named by a merge, its items included',
    schema: {
      type: 'object',
      properties: {
        list: {
          type: 'array',
          items: {
            type: 'object',
            properties: { a: { type: 'string' }, b: { type: 'string' } },
          },
        },
        other: { type: 'string' },
      },
    },
    operations: [
      { kind: 'load', value: { list: [{ a: '1', b: '2' }, {}], other: 'o' } },
      { path: '', value: { list: [{ a: 'x' }] }, merge: true },
    ],
  },
  {
    title: 'clears an object named by a merge with an undefined value',
    schema: {
      type: 'object',
      properties: {
        o: { type: 'object', properties: { x: { type: 'string' } } },
        on: { type: 'boolean' },
      },
    },
    operations: [
      { kind: 'load', value: { o: { x: 'x0' }, on: true } },
      { path: '', value: { o: undefined, on: false }, merge: true },
    ],
  },
] satisfies {
  title: string;
  schema: object;
  operations: Settlement[];
}[])('$title', ({ schema, operations }) => {
  const state = createSettlementState(blueprint(schema), {
    disableAutomaticWrites: false,
    unsetOnInactive: false,
  });
  let before: State | undefined;
  for (const operation of operations) {
    const expected = step(schema, before, operation);
    compareSettlementReading(
      state,
      settle(state, operationInput(operation)),
      expected,
    );
    before = expected.state;
  }
});
