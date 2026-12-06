import { expect, it } from 'vitest';

import { ajvConditionProvider } from '../../../__tests__/step-reference/ajvConditionProvider';
import { blueprint } from '../../../blueprint';
import type { BlueprintSchema } from '../../../blueprint';
import { operationInput } from '../../__tests__/fixtures/operationInput';
import { operation as settle } from '../operation';
import { createSettlementState } from '../utils/state/createSettlementState';

/** Schemas that revisit a selection at the root or on a child with explicit null syntax. */
const forms = [
  {
    path: '',
    schema: {
      type: 'object',
      properties: { flag: { type: 'boolean' } },
      oneOf: [
        { controls: { active: './flag' }, title: 'enabled' },
        { controls: { active: '!./flag' }, title: 'disabled' },
      ],
    },
  },
  {
    path: '/x',
    schema: {
      type: 'object',
      properties: {
        flag: { type: 'boolean' },
        x: { type: ['string', 'null'] },
      },
      if: { properties: { flag: { const: true } } },
      then: { properties: { x: { title: 'enabled' } } },
      else: { properties: { x: { title: 'disabled' } } },
    },
  },
] satisfies readonly { path: string; schema: BlueprintSchema }[];

it.each(forms)(
  "a field's effective schema is the same object after its selections return to an earlier set (path: '$path')",
  ({ path, schema }) => {
    const condition = ajvConditionProvider();
    const state = createSettlementState(blueprint(schema), {
      disableAutomaticWrites: false,
      unsetOnInactive: false,
      predicate: (schema, value) => condition(schema)?.(value),
    });
    const read = (outcome: ReturnType<typeof settle>) => {
      if (outcome.kind !== 'settled') throw Error('Expected a settlement');
      expect(outcome.checkpoint).toBe('final');
      const field = Array.from(outcome.published.fields.values()).find(
        ({ context }) => context.dataPath === path,
      );
      if (!field?.effectiveSchema)
        throw Error('Missing solved schema at ' + path);
      return field.effectiveSchema.schema;
    };
    const before = read(
      settle(state, operationInput({ kind: 'load', value: { flag: false } })),
    );
    const enabled = read(
      settle(state, operationInput({ path: '/flag', value: true })),
    );
    const after = read(
      settle(state, operationInput({ path: '/flag', value: false })),
    );
    expect(before).toMatchObject({ title: 'disabled' });
    expect(enabled).toMatchObject({ title: 'enabled' });
    // Observed: queueSchemaEvent.ts emits a schema event when the node's effective schema object changes.
    expect(after).toBe(before);
  },
);
