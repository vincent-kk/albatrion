import type { Random } from '../../fixtures/createRandom';
import { type MutableSchema, listSchemas } from './listSchemas';
import type { Form } from './playForm';

/**
 * Give the arrays of a form rows as their default, and a condition to some, so that they appear with it.
 * @param form - The form; it is not changed.
 * @param random - Draws which arrays, the rows and the conditions.
 * @returns The changed form; undefined when no array got a default.
 */
export function addArrayDefaults(form: Form, random: Random): Form | undefined {
  const schema: MutableSchema = structuredClone(form.schema);
  let isChanged = false;
  for (const [, array] of listSchemas(schema)) {
    const row = array.items && [array.items.type].flat()[0];
    const isOpen =
      [array.type].flat().includes('array') && array.default === undefined;
    if (!isOpen || !['object', 'number'].includes(row)) continue;
    if (random.next() >= 0.9) continue;
    if (!array.controls?.active && random.next() < 0.5)
      array.controls = { ...array.controls, active: '/on === 1' };
    array.default = Array.from({ length: 1 + random.int(2) }, () =>
      row === 'number' ? 1 + random.int(3) : drawRow(array.items, random),
    );
    isChanged = true;
  }
  return isChanged ? { ...form, schema } : undefined;
}

/** Draw values for some of the numbers a row declares. */
function drawRow(
  { properties = {} }: MutableSchema,
  { next, int }: Random,
): object {
  return Object.fromEntries(
    Object.entries<MutableSchema>(properties)
      .filter(([, { type }]) => type === 'number' && next() < 0.7)
      .map(([name]) => [name, 1 + int(3)]),
  );
}
