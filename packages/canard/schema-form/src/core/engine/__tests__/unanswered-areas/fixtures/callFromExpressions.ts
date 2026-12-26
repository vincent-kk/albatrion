import type { Random } from '../../fixtures/createRandom';
import { type MutableSchema, listSchemas } from './listSchemas';
import type { Form } from './playForm';

/**
 * Pass the result of some expressions of a form through the function `pass` of its context.
 * @param form - The form; it is not changed.
 * @param control - Which expressions: the formulas or the conditions.
 * @param random - Draws the expressions.
 * @returns The changed form; undefined when no expression was changed.
 */
export function callFromExpressions(
  form: Form,
  control: 'derived' | 'active',
  random: Random,
): Form | undefined {
  const schema: MutableSchema = structuredClone(form.schema);
  let isChanged = false;
  for (const [, { controls }] of listSchemas(schema)) {
    if (typeof controls?.[control] !== 'string' || random.next() >= 0.6)
      continue;
    controls[control] = '@.pass(' + controls[control] + ')';
    isChanged = true;
  }
  return isChanged ? { ...form, schema } : undefined;
}
