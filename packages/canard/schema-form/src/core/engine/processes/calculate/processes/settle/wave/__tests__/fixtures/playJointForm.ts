import { expect } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import { type FieldNode, SetValueOption } from '@/schema-form/core/surface';

import { openJointForm } from '../../../../../__tests__/fixtures/openJointForm';
import { number, object } from './schemaPieces';

/** A form with conditions whose handlers write, and what it shows after each input. */
export type JointCase = [
  title: string,
  fields: object,
  initial: object,
  /** What the handlers of `t` and `s` write once their field is 1; `t` is asked first. */
  writes: { readonly t?: object; readonly s: object },
  /** What is merged into the form, and the form after it without `t` and `s`. */
  steps: readonly (readonly [input: object, output: object])[],
  form?: object,
];

/**
 * Give the inputs of a case to its form and compare what the form shows after each.
 * @param joint - The case.
 */
export function playJointForm(
  ...[, fields, initial, writes, steps, form]: JointCase
): void {
  const trigger = (write?: object) => ({
    ...number,
    controls: {
      inject: (value: unknown) => (value === 1 ? write : undefined),
    },
  });
  const jsonSchema = object(
    { on: number, t: trigger(writes.t), s: trigger(writes.s), ...fields },
    form,
  );
  const root = openJointForm(
    () =>
      nodeFromJSONSchema({
        jsonSchema: jsonSchema as Parameters<
          typeof nodeFromJSONSchema
        >[0]['jsonSchema'],
        defaultValue: initial,
      }) as unknown as FieldNode,
  );
  for (const [input, output] of steps) {
    try {
      root.setValue(input as never, SetValueOption.Merge);
    } catch (error) {
      // The form has settled when the call reports that the types of a field conflict.
      expect(String(error)).toContain('conflict');
    }
    const { t: _t, s: _s, ...rest } = root.outputValue as Record<string, unknown>;
    expect(rest).toEqual(output);
  }
}
