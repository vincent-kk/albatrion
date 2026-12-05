import { expect, it } from 'vitest';

import { step } from '../../../__tests__/step-reference/step';
import type {
  Schema,
  Settlement,
  State,
} from '../../../__tests__/step-reference/types';
import { blueprint } from '../../../blueprint';
import { operationInput } from '../../__tests__/fixtures/operationInput';
import { operation as settle } from '../operation';
import { createSettlementState } from '../utils/state/createSettlementState';

/** Compare an unbounded reference overlay rooted at one or two fragments. */
function recursiveFragment(secondGate = false): Schema {
  return {
    $ref: '#/$defs/base',
    allOf: [
      { controls: { active: './on' }, $ref: '#/$defs/overlay' },
      ...(secondGate
        ? [{ controls: { active: './other' }, $ref: '#/$defs/overlay' }]
        : []),
    ],
    $defs: {
      base: {
        type: 'object',
        properties: {
          on: { type: 'boolean' },
          other: { type: 'boolean' },
          value: { type: 'string' },
          next: { $ref: '#/$defs/base' },
        },
      },
      overlay: {
        properties: {
          value: { minLength: 3 },
          next: { $ref: '#/$defs/overlay' },
        },
      },
    },
  };
}

it.each([false, true])(
  'reads a self-recursive overlay from the root with a second referring fragment %s',
  (secondGate) => {
    const schema = recursiveFragment(secondGate);
    const state = createSettlementState(blueprint(schema), {
      disableAutomaticWrites: false,
      unsetOnInactive: false,
    });
    const operations: Settlement[] = [
      {
        kind: 'load',
        value: {
          on: true,
          other: false,
          next: { on: false, next: { value: 'v' } },
        },
      },
      { path: '/next/on', value: true },
      { path: '/on', value: false },
      ...(secondGate ? [{ path: '/other', value: true }] : []),
    ];
    const target = '/next/next/value';
    let previous: State | undefined;
    for (const [index, operation] of operations.entries()) {
      const expected = [3, 3, undefined, 3][index];
      const reference = step(schema, previous, operation);
      const result = settle(state, operationInput(operation));
      if (result.kind !== 'settled')
        throw Error('Expected a completed operation');
      const field = [...result.published.fields.values()].find(
        ({ context }) => context.dataPath === target,
      );
      const authored =
        reference.state.committedCallbacks?.schemas.get(target)?.jsonSchema;
      const published = field?.context.jsonSchema;
      expect(reference.readings.get(target)?.isLive).toBe(true);
      expect(field?.value).toBe('v');
      expect(
        typeof authored === 'object' ? authored.minLength : undefined,
      ).toBe(expected);
      expect(
        typeof published === 'object' ? published.minLength : undefined,
      ).toBe(expected);
      previous = reference.state;
    }
  },
);

it.each([
  [0, 3],
  [5, 7],
  [10, 12],
])(
  'uses %i supplied hops with %i recursive overlay templates',
  (depth, expectedCount) => {
    const analysis = blueprint(recursiveFragment());
    const count = () =>
      analysis.nodes.filter((node) =>
        node.declarations.some(
          ({ schemaPath }) => schemaPath === '#/$defs/base',
        ),
      ).length;
    expect(count()).toBe(3);
    let value: Record<string, unknown> = { on: false, value: 'v' };
    for (let index = 0; index < depth; index++)
      value = { on: true, next: value };
    const state = createSettlementState(analysis, {
      disableAutomaticWrites: false,
      unsetOnInactive: false,
    });
    const result = settle(state, operationInput({ kind: 'load', value }));
    expect(result.kind).toBe('settled');
    expect(count()).toBe(expectedCount);
  },
);

it.each([5, 10])(
  'keeps two-hop fragments within three recursive templates at depth %s',
  (depth) => {
    const schema: Schema = {
      type: 'array',
      items: { $ref: '#/$defs/item' },
      $defs: {
        item: {
          type: 'object',
          properties: {
            on: { type: 'boolean' },
            value: { type: 'string' },
            children: { type: 'array', items: { $ref: '#/$defs/item' } },
          },
          allOf: [
            {
              controls: { active: './on' },
              properties: {
                children: {
                  items: {
                    properties: {
                      children: {
                        items: { properties: { value: { minLength: 3 } } },
                      },
                    },
                  },
                },
              },
            },
          ],
        },
      },
    };
    const analysis = blueprint(schema);
    let value: Record<string, unknown> = { on: false, value: 'v' };
    for (let index = 1; index < depth; index++)
      value = { on: true, children: [value] };
    const state = createSettlementState(analysis, {
      disableAutomaticWrites: false,
      unsetOnInactive: false,
    });
    const result = settle(
      state,
      operationInput({ kind: 'load', value: [value] }),
    );
    expect(result.kind).toBe('settled');
    const templates = analysis.nodes.filter((node) =>
      node.declarations.some(({ schemaPath }) => schemaPath === '#/$defs/item'),
    );
    expect(templates).toHaveLength(3);
  },
);
