import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import type { AuthoredSchema } from '@/schema-form/core/engine/foundations/types/jsonSchema';
import { FormErrorCode } from '@/schema-form/errors';

const number = { type: 'number' };
const names = { properties: { x: number } };
const rows = { items: number, controls: { active: '/g === 1' } };

/** Fields that show a list although no declaration in effect gives it rows. */
const FIELDS: Readonly<Record<string, object>> = {
  'names alone': names,
  'literals alone': { enum: [5, 6] },
  'names beside rows under a condition': { allOf: [rows, names] },
  'literals beside rows under a condition': { enum: [5], allOf: [rows] },
};
/** Each verb with its arguments, inside and outside the list. */
const VERBS: readonly (readonly [verb: string, ...args: unknown[]])[] = [
  ['push', 21],
  ['insert', 0, 21],
  ['insert', 2, 21],
  ['insert', 3, 21],
  ['update', 1, 21],
  ['update', 2, 21],
  ['remove', 0],
  ['remove', 2],
  ['pop'],
  ['clear'],
];

/** Run one verb at `/p` and read its answer and what the form shows after it. */
const run = (p: object, [verb, ...parameters]: (typeof VERBS)[number]) => {
  const root = nodeFromJSONSchema({
    jsonSchema: { type: 'object', properties: { g: number, p } } as AuthoredSchema,
    defaultValue: { g: 0, p: [7, 8] } as never,
  });
  const edit: unknown = Reflect.get(root.find('/p')!, verb);
  if (typeof edit !== 'function') throw new Error('No method ' + verb);
  const answer: unknown = Reflect.apply(edit, root.find('/p'), parameters);
  return { answer, value: root.find('/p')!.value };
};

it.each(Object.entries(FIELDS))('edits a list that a field with %s shows as a list with rows', (_, field) => {
  for (const verb of VERBS)
    expect(run(field, verb), verb.join(' ')).toEqual(run({ type: 'array', items: number }, verb));
});

it('refuses the verbs where such a field shows no list', () => {
  const root = nodeFromJSONSchema({
    jsonSchema: { type: 'object', properties: { p: names } } as AuthoredSchema,
    defaultValue: { p: { x: 1 } } as never,
  });
  const push: unknown = Reflect.get(root.find('/p')!, 'push');
  if (typeof push !== 'function') throw new Error('No method push');
  expect(() => Reflect.apply(push, root.find('/p'), [1])).toThrow(
    expect.objectContaining({ code: FormErrorCode.ArrayMethodOnNonArray }),
  );
  expect(root.value).toEqual({ p: { x: 1 } });
});
