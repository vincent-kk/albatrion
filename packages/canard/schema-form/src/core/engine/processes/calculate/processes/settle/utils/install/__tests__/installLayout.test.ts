import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import type { AuthoredSchema } from '@/schema-form/core/engine/foundations/types/jsonSchema';
import type { FieldNode } from '@/schema-form/core/surface';

const number = { type: 'number' };
const rows = { items: number };
const names = { properties: { x: number } };

/** Declare `k` while a condition holds. */
const piece = (k: object, active: string) => ({
  controls: { active },
  properties: { k },
});

/** Open a field that shows as a number until `a` turns, let a handler give it a value, and read the field once `a` has turned. */
const give = (pieces: object[], value: unknown, isTurning: boolean) => {
  const inject = (w: unknown) =>
    w === 1 ? { '/k': value, ...(isTurning && { '/a': 1 }) } : undefined;
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: { a: number, w: { ...number, controls: { inject } } },
      allOf: [
        ...pieces.map((k) => piece(k, '/a === 0')),
        piece({ title: 't' }, '/a === 1'),
      ],
    } as unknown as AuthoredSchema,
    defaultValue: { a: 0 } as never,
  }) as FieldNode;
  root.find('/w')!.setValue(1 as never);
  if (!isTurning) root.find('/a')!.setValue(1 as never);
  return root.outputValue;
};

it.each<[string, object, unknown, object]>([
  ['the row of a list', rows, [9], { k: [undefined] }],
  ['the name of an object', names, { x: 9 }, {}],
  ['the name beside a key', names, { x: 9, n: 10 }, { k: { n: 10 } }],
])('leaves a number without %s that a handler gives it', (_, given, value, left) => {
  for (const pieces of [[given, number], [number, given]])
    for (const isTurning of [true, false])
      expect(give(pieces, value, isTurning)).toEqual({ a: 1, w: 1, ...left });
});
