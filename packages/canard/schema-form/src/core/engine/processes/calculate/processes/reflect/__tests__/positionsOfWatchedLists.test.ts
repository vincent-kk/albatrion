import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import type { FieldNode } from '@/schema-form/core/surface';

const number = { type: 'number' };

/** `watch` and a formula read one path alike. A list holds its positions and nothing else (`isCanonicalArrayIndex`). */
it.each<[path: string, value: unknown]>([
  ['/a/1', 7],
  ['/a/length', undefined],
  ['/a/01', undefined],
  ['/a/2', undefined],
  ['/u/0/1', 2],
  ['/u/length', undefined],
  ['/u/0/length', undefined],
  // An object can have a key of that name.
  ['/o/length', 4],
])('watch reads %s as a formula does', (path, value) => {
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: {
        a: { type: 'array', items: number },
        o: { type: 'object', properties: { length: number } },
        f: { ...number, controls: { derived: path, watch: [path] } },
      },
    } as Parameters<typeof nodeFromJSONSchema>[0]['jsonSchema'],
    defaultValue: { a: [3, 7], o: { length: 4 }, u: [[1, 2]] },
  }) as FieldNode;
  const field = root.find('/f')!;
  expect(field.watchValues).toEqual([value]);
  expect(field.value).toBe(value);
});
