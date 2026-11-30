import { expect, it } from 'vitest';

import { step } from '../../../__tests__/step-reference/step';
import type {
  Settlement,
  State,
} from '../../../__tests__/step-reference/types';
import { blueprint } from '../../../blueprint';
import { compareSettlementReading } from '../../__tests__/fixtures/compareSettlementReading';
import { operationInput } from '../../__tests__/fixtures/operationInput';
import { createSettlementState, operation as settle } from '../../operation';

it('retains each opted-out item and restores the extent of a clearing array', () => {
  const schema = {
    type: 'object',
    properties: {
      open: { type: 'boolean' },
      list: {
        type: 'array',
        controls: { active: '../open', unsetOnInactive: true },
        items: { type: 'string', controls: { unsetOnInactive: false } },
      },
    },
  };
  const operations: Settlement[] = [
    { kind: 'load', value: { open: true, list: ['first', 'mid', 'last'] } },
    { path: '/list/1', value: undefined },
    { path: '/open', value: false },
    { path: '/open', value: true },
  ];
  const state = createSettlementState(blueprint(schema), {
    disableAutomaticWrites: false,
    unsetOnInactive: false,
  });
  let before: State | undefined;
  for (const operation of operations) {
    const reference = step(schema, before, operation);
    compareSettlementReading(
      state,
      settle(state, operationInput(operation)),
      reference,
    );
    before = reference.state;
  }
  expect(before?.committed.get('')?.output).toEqual({
    open: true,
    list: ['first', null, 'last'],
  });
});

it.each([
  {
    title: 'keeps the item of a cleared array for descendants already inactive',
    schema: {
      type: 'object',
      properties: {
        open: { type: 'boolean' },
        list: {
          type: 'array',
          controls: { active: '../open', unsetOnInactive: true },
          items: {
            type: 'object',
            properties: {
              show: { type: 'boolean' },
              drop: { type: 'number', controls: { active: '../show' } },
              keep: {
                type: 'number',
                controls: { active: '../show', unsetOnInactive: false },
              },
            },
          },
        },
      },
    },
    operations: [
      { kind: 'load', value: { open: true, list: [] } },
      { kind: 'push', path: '/list', value: { show: true, drop: 11, keep: 12 } },
      { path: '/list/0/show', value: false },
      { path: '/open', value: false },
      { path: '/open', value: true },
    ],
    output: { open: true, list: [{}] },
  },
  {
    title: 'keeps an item already inactive when its clearing array leaves',
    schema: {
      type: 'object',
      properties: {
        open: { type: 'boolean' },
        show: { type: 'boolean' },
        list: {
          type: 'array',
          controls: { active: '../open', unsetOnInactive: true },
          items: {
            type: 'object',
            controls: { active: '../../show', unsetOnInactive: false },
            properties: { x: { type: 'number' } },
          },
        },
      },
    },
    operations: [
      {
        kind: 'load',
        value: { open: true, show: true, list: [{ x: 5, z: 4 }] },
      },
      { path: '/show', value: false },
      { path: '/open', value: false },
      { path: '/open', value: true },
      { path: '/show', value: true },
    ],
    output: { open: true, show: true, list: [{ x: 5, z: 4 }] },
  },
] satisfies {
  title: string;
  schema: object;
  operations: Settlement[];
  output: object;
}[])('$title', ({ schema, operations, output }) => {
  const state = createSettlementState(blueprint(schema), {
    disableAutomaticWrites: false,
    unsetOnInactive: false,
  });
  let before: State | undefined;
  for (const operation of operations) {
    const reference = step(schema, before, operation);
    compareSettlementReading(
      state,
      settle(state, operationInput(operation)),
      reference,
    );
    before = reference.state;
  }
  expect(before?.committed.get('')?.output).toEqual(output);
});
