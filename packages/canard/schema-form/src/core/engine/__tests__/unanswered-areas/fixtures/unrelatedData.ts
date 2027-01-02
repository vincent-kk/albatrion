import { isArray, isPlainObject } from '@winglet/common-utils/filter';

import type { Random } from '../../fixtures/createRandom';
import type { InputReading } from './playForm';

/** Starts the names of the fields added beside those of a form. */
const PREFIX = 'unrelated';
/** Tell a name or an address of such a field, or an address below one. A form that names its root has them in each expansion. */
export const isUnrelated = (address: string): boolean =>
  address.split('/').some((name) => name.startsWith(PREFIX));
const NUMBER = { type: 'number' };

/** Fields no expression of a form reads: a number, rows with a condition, and an object and rows it hides. */
const UNRELATED_FIELDS = {
  unrelatedNumber: NUMBER,
  unrelatedRows: {
    type: 'array',
    items: {
      type: 'object',
      properties: { x: NUMBER },
      allOf: [{ controls: { active: './x === 1' }, properties: { q: NUMBER } }],
    },
  },
  unrelatedObject: {
    type: 'object',
    controls: { active: '../unrelatedNumber === 5' },
    properties: { x: NUMBER },
  },
  unrelatedHiddenRows: {
    type: 'array',
    controls: { active: '../unrelatedNumber === 5' },
    items: { type: 'object', properties: { x: NUMBER } },
  },
};

/**
 * Add the unrelated fields to the root of a form.
 * @param schema - An object schema; it is not changed.
 * @returns The schema with the added properties.
 */
export const addUnrelatedFields = (
  schema: Readonly<Record<string, unknown>>,
): Record<string, unknown> => ({
  ...schema,
  properties: { ...(schema.properties as object), ...UNRELATED_FIELDS },
});

/**
 * Draw values for some of the unrelated fields.
 * @param random - The source of the draws.
 * @returns The values by field name; often not every field has one.
 */
export function drawUnrelatedData({ next, int }: Random): object {
  return {
    ...(next() < 0.7 && {
      unrelatedRows: Array.from({ length: int(4) }, () => ({ x: int(3) })),
    }),
    ...(next() < 0.4 && { unrelatedObject: { x: 1 } }),
    ...(next() < 0.4 && { unrelatedHiddenRows: [{ x: 1 }] }),
    ...(next() < 0.2 && { unrelatedNumber: next() < 0.5 ? 5 : 1 }),
  };
}

/**
 * Leave the unrelated fields out of what a form showed.
 * @param readings - The readings of the form.
 * @returns Copies without them, which a form without the fields can be compared with.
 */
export const omitUnrelated = (
  readings: readonly InputReading[],
): InputReading[] =>
  readings.map(({ values, output, ...end }) => ({
    ...end,
    values: omitFields(values) as InputReading['values'],
    output: omitFields(output),
  }));

/** Leave the unrelated names or addresses out of a value, also inside it: a form that names its root has them there. */
const omitFields = (value: unknown): unknown => {
  if (isArray(value)) return value.map(omitFields);
  if (!isPlainObject(value)) return value;
  return Object.fromEntries(
    Object.entries(value).flatMap(([name, each]) =>
      isUnrelated(name) ? [] : [[name, omitFields(each)]],
    ),
  );
};
