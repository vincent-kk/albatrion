import { describe, expect, it } from 'vitest';

import type { BlueprintSchema } from '../../../structures/blueprint';
import {
  createGateChain,
  gateRedecideForms,
} from './fixtures/gateRedecideForms';
import { readSettledForm } from './fixtures/readSettledForm';
import { reorderProperties } from './fixtures/reorderProperties';

/** Every order of a list; the forms here have at most four root properties. */
const permutations = (names: string[]): string[][] =>
  names.length <= 1
    ? [names]
    : names.flatMap((name, index) =>
        permutations([
          ...names.slice(0, index),
          ...names.slice(index + 1),
        ]).map((rest) => [name, ...rest]),
      );

/** The schema under every root order, with nested properties as authored and reversed. */
const declarationOrders = (schema: BlueprintSchema): BlueprintSchema[] =>
  permutations(Object.keys(Reflect.get(Object(schema), 'properties'))).flatMap(
    (rootOrder) =>
      [false, true].map((isReversed) =>
        reorderProperties(schema, (names, pointer) =>
          pointer === ''
            ? rootOrder
            : isReversed
              ? [...names].reverse()
              : names,
        ),
      ),
  );

describe('a gate decides again when a path it read changes later in the same load', () => {
  it.each(gateRedecideForms)(
    '$name reads consistently in every declaration order',
    ({ schema, load, value, freshSnapshot = value, types = {} }) => {
      const required = { value, types, status: 'stable' };
      const typePaths = Object.keys(types);
      const readings = declarationOrders(schema).map((variant) =>
        readSettledForm(variant, load, typePaths),
      );
      expect(readings).toStrictEqual(readings.map(() => required));
      expect(readSettledForm(schema, freshSnapshot, typePaths)).toStrictEqual({
        value: freshSnapshot,
        types,
        status: 'stable',
      });
    },
  );

  it.each([2, 5, 10])(
    'a chain of %i gates on one host admits every link in either order',
    (length) => {
      const { schema, value } = createGateChain(length);
      const forward = reorderProperties(schema, (names) => [...names].reverse());
      expect(readSettledForm(schema, { s0: 1 })).toStrictEqual({
        value,
        types: {},
        status: 'stable',
      });
      expect(readSettledForm(forward, { s0: 1 }).value).toStrictEqual(
        readSettledForm(schema, { s0: 1 }).value,
      );
    },
  );

  it('a gate that reads what it creates and stays false settles without an error', () => {
    const schema: BlueprintSchema = {
      type: 'object',
      properties: {
        p: {
          type: 'string',
          default: 'x',
          controls: { active: '../p !== undefined' },
        },
      },
    };
    expect(readSettledForm(schema, {})).toStrictEqual({
      value: {},
      types: {},
      status: 'stable',
    });
  });

  it('a gate that alternates on what it creates ends in the wheel budget error', () => {
    const schema: BlueprintSchema = {
      type: 'object',
      properties: {
        p: {
          type: 'string',
          default: 'x',
          controls: { active: '../p === undefined' },
        },
      },
    };
    expect(readSettledForm(schema, {})).toStrictEqual({
      value: undefined,
      types: {},
      status: 'thrown',
      thrown: 'SCHEMA_FORM_ERROR.BUDGET_EXCEEDED',
    });
  });
});
