import { expect, it } from 'vitest';

import { ajvConditionProvider } from '../../../__tests__/step-reference/ajvConditionProvider';
import { step } from '../../../__tests__/step-reference/step';
import type {
  Schema,
  Settlement,
  State,
} from '../../../__tests__/step-reference/types';
import { blueprint } from '../../../blueprint';
import { compareSettlementReading } from '../../__tests__/fixtures/compareSettlementReading';
import { operationInput } from '../../__tests__/fixtures/operationInput';
import { operation as settle } from '../operation';
import { createSettlementState } from '../utils/state/createSettlementState';

/**
 * Recursive item whose gate contributes a facet to its own children's values.
 * @param form - Whether the gate is a fragment's `active` or an `if`
 * @returns Array of items that refer back to the item template
 */
const recursiveForm = (form: 'active' | 'if'): Schema => {
  const contribution = {
    properties: {
      children: { items: { properties: { value: { minLength: 3 } } } },
    },
  };
  return {
    type: 'array',
    items: { $ref: '#/$defs/item' },
    $defs: {
      item: {
        type: 'object',
        properties: {
          kind: { type: 'string' },
          value: { type: 'string' },
          children: { type: 'array', items: { $ref: '#/$defs/item' } },
        },
        ...(form === 'if'
          ? {
              if: {
                properties: { kind: { const: 'strict' } },
                required: ['kind'],
              },
              then: contribution,
            }
          : {
              allOf: [
                { controls: { active: "./kind === 'strict'" }, ...contribution },
              ],
            }),
      },
    },
  };
};

it.each(['active', 'if'] as const)(
  'binds a recursive item’s %s contribution to its own children at every operation',
  (form) => {
    const schema = recursiveForm(form);
    const provider = ajvConditionProvider();
    const state = createSettlementState(blueprint(schema), {
      disableAutomaticWrites: false,
      unsetOnInactive: false,
      predicate: (condition, value) => provider(condition)?.(value),
    });
    const leaf = { kind: 'loose', value: 'a' };
    const operations: Settlement[] = [
      {
        kind: 'load',
        value: [
          {
            kind: 'strict',
            value: 'a',
            children: [{ kind: 'loose', value: 'a', children: [leaf] }],
          },
          {
            kind: 'loose',
            value: 'a',
            children: [
              {
                kind: 'strict',
                value: 'a',
                children: [
                  {
                    kind: 'loose',
                    value: 'a',
                    children: [{ kind: 'strict', value: 'a', children: [leaf] }],
                  },
                ],
              },
            ],
          },
        ],
      },
      { path: '/1/kind', value: 'strict' },
      { path: '/1/children/0/kind', value: 'loose' },
    ];
    let before: State | undefined;
    for (const operation of operations) {
      const expected = step(schema, before, operation, {
        conditionProvider: provider,
      });
      const actual = settle(state, operationInput(operation));
      compareSettlementReading(state, actual, expected);
      if (actual.kind !== 'settled') throw Error('Expected a completed operation');
      const facets = [...actual.published.fields.values()].map(({ context }) => {
        const reference =
          expected.state.committedCallbacks?.schemas.get(context.dataPath)
            ?.jsonSchema;
        const engine = context.jsonSchema;
        return [
          context.dataPath,
          typeof engine === 'object' ? engine.minLength : undefined,
          typeof reference === 'object' ? reference.minLength : undefined,
        ];
      });
      expect(facets.map(([path, engine]) => [path, engine])).toEqual(
        facets.map(([path, , reference]) => [path, reference]),
      );
      expect(facets.some(([, , reference]) => reference === 3)).toBe(true);
      before = expected.state;
    }
  },
);
