import { isPlainObject } from '@winglet/common-utils/filter';

import type { Random } from '../../fixtures/createRandom';
import type { Form } from './playForm';
import { addUnrelatedFields, drawUnrelatedData } from './unrelatedData';

/**
 * Write a value of one root field as a merge of the root, which can carry the unrelated data too.
 * @param form - The form and its inputs.
 * @returns The same form; such a merge settles as the write does.
 */
export const mergeRootWrites = (form: Form): Form => ({
  ...form,
  steps: form.steps.map((step) => {
    const [address, value] = (step.set ?? []) as [unknown, unknown];
    const [name, ...below] = [address].flat();
    const isRootWrite =
      typeof name === 'string' && !below.length && typeof value !== 'object';
    return isRootWrite && value !== undefined
      ? { merge: { [name]: value } }
      : step;
  }),
});

/**
 * Add fields no expression reads to a form, and values for them to its load and to every write of the root.
 * @param form - A form whose root is an object with an initial object.
 * @param random - The source of the values.
 * @returns The wider form.
 */
export function addUnrelatedData(form: Form, random: Random): Form {
  const widen = (value: unknown): unknown =>
    isPlainObject(value) ? { ...value, ...drawUnrelatedData(random) } : value;
  return {
    ...form,
    schema: addUnrelatedFields(form.schema),
    initial: widen(form.initial),
    steps: form.steps.map((step) => ({
      ...step,
      ...('merge' in step && { merge: widen(step.merge) }),
      ...('overwrite' in step && { overwrite: widen(step.overwrite) }),
    })),
  };
}
