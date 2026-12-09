import { expect, it } from 'vitest';

import { ajvConditionProvider } from '../../../__tests__/step-reference/ajvConditionProvider';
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

/** An authored edge repeated in both the base and the gated contribution. */
type Edge = 'items' | 'prefixItems' | 'properties';

/**
 * Declare one child located one recursive hop below its item.
 * @param edge - Syntax used for the child slot.
 * @param child - Contribution at that slot.
 * @returns Schema attaching the child declaration.
 */
function hop(
  edge: Edge,
  child: Schema,
): { properties: Record<string, Schema> } {
  if (edge === 'properties') return { properties: { next: child } };
  return {
    properties: {
      next: {
        type: 'array',
        [edge]: edge === 'items' ? child : [child],
      },
    },
  };
}

/**
 * Build alternating discriminator values and preserve every recursive container.
 * @param edge - Syntax that determines whether the next child is positional.
 * @param depth - Number of descendant items.
 * @returns Supplied input ending in a live item.
 */
function nestedInput(edge: Edge, depth: number): Record<string, unknown> {
  const data: Record<string, unknown> = {
    kind: depth === 2 ? 'strict' : 'loose',
  };
  if (depth === 0) return data;
  const next = nestedInput(edge, depth - 1);
  return { ...data, next: edge === 'properties' ? next : [next] };
}

it.each([
  { name: 'minLength', patch: { properties: { value: { minLength: 3 } } } },
  { name: 'required', patch: { required: ['value'] } },
  {
    name: 'derived',
    patch: { properties: { value: { controls: { derived: "'set'" } } } },
  },
  { name: 'default', patch: { properties: { value: { default: 'set' } } } },
  {
    name: 'if and else',
    edge: 'prefixItems',
    patch: { properties: { value: { minLength: 3 } } },
  },
  {
    name: 'property recursion',
    edge: 'properties',
    patch: { properties: { value: { minLength: 3 } } },
  },
  {
    name: 'mutual recursion',
    edge: 'properties',
    patch: { properties: { value: { minLength: 3 } } },
  },
] as const satisfies readonly { name: string; patch: Schema; edge?: Edge }[])(
  'keeps $name at its two-hop host through a five-level history',
  (sample) => {
    const { name, patch } = sample;
    const edge: Edge = sample.edge ?? 'items';
    const branch = hop(edge, hop(edge, patch));
    const mutual = name === 'mutual recursion';
    const item = (next: string): Schema => ({
      type: 'object',
      properties: {
        kind: { type: 'string' },
        value: { type: 'string' },
        ...hop(edge, { $ref: '#/$defs/' + next }).properties,
      },
      ...(name === 'if and else'
        ? {
            if: {
              properties: { kind: { const: 'strict' } },
              required: ['kind'],
            },
            then: branch,
            else: hop(
              edge,
              hop(edge, { properties: { value: { minLength: 2 } } }),
            ),
          }
        : {
            allOf: [{ controls: { active: "./kind === 'strict'" }, ...branch }],
          }),
    });
    const schema: Schema = {
      $ref: '#/$defs/item',
      $defs: {
        item: item(mutual ? 'alternate' : 'item'),
        ...(mutual ? { alternate: item('item') } : {}),
      },
    };
    const depth = 5;
    const hopPath = edge === 'properties' ? '/next' : '/next/0';
    const target = hopPath.repeat(depth);
    const provider = ajvConditionProvider();
    const state = createSettlementState(blueprint(schema), {
      disableAutomaticWrites: false,
      unsetOnInactive: false,
      predicate: (condition, value) => provider(condition)?.(value),
    });
    const operations: Settlement[] = [
      { kind: 'load', value: nestedInput(edge, depth) },
      { path: hopPath.repeat(depth - 1) + '/kind', value: 'strict' },
      { path: hopPath.repeat(depth - 2) + '/kind', value: 'loose' },
    ];
    let previous: State | undefined;
    for (const [index, operation] of operations.entries()) {
      const reference = step(schema, previous, operation, {
        conditionProvider: provider,
      });
      const result = settle(state, operationInput(operation));
      if (result.kind !== 'settled')
        throw Error('Expected a completed operation');
      const field = [...result.published.fields.values()].find(
        ({ context }) => context.dataPath === target + '/value',
      );
      const schemaPath = name === 'required' ? target : target + '/value';
      const published = [...result.published.fields.values()].find(
        ({ context }) => context.dataPath === schemaPath,
      )?.context.jsonSchema;
      const oracle =
        reference.state.committedCallbacks?.schemas.get(schemaPath)?.jsonSchema;
      const key = name === 'required' ? 'required' : 'minLength';
      if (name === 'default' || name === 'derived') {
        expect(field?.value).toEqual(
          reference.readings.get(target + '/value')?.value,
        );
        if (index === 0) expect(field?.value).toBe('set');
      } else {
        const expected =
          index < 2
            ? name === 'required'
              ? ['value']
              : 3
            : name === 'if and else'
              ? 2
              : undefined;
        expect(typeof oracle === 'object' ? oracle[key] : undefined).toEqual(
          expected,
        );
        expect(
          typeof published === 'object' ? published[key] : undefined,
        ).toEqual(expected);
      }
      expect(field).toBeDefined();
      previous = reference.state;
    }
  },
);
