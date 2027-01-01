import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import type { FieldNode } from '@/schema-form/core/surface';

const number = { type: 'number' };
/** Open a form whose piece requires names of `a` while `on` is 1, and read the marks at some addresses at each value of `on`. */
const readMarks = (
  a: object,
  value: unknown,
  required: string[],
  addresses: string[],
  first: 0 | 1,
) => {
  const allOf = [{ controls: { active: '/on === 1' }, required }];
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: { on: number, a: { ...a, allOf } },
    } as Parameters<typeof nodeFromJSONSchema>[0]['jsonSchema'],
    defaultValue: { on: first, a: value },
  }) as FieldNode;
  const read = () => addresses.map((address) => root.find(address)?.isRequired);
  const marks = { [first]: read() };
  root.find('/on')!.setValue(1 - first);
  marks[1 - first] = read();
  root.find('/on')!.setValue(first);
  expect(read()).toEqual(marks[first]);
  return marks;
};

it.each([0, 1] as const)(
  'marks no row of a list for a name its list requires, opened with on %i',
  (first) => {
    const list = { type: 'array', items: number, prefixItems: [number] };
    for (const name of ['', '0', '1'])
      expect(readMarks(list, [7, 8], [name], ['/a/0', '/a/1'], first)).toEqual({
        0: [false, false],
        1: [false, false],
      });
  },
);

it.each([0, 1] as const)(
  'marks the property of the name, an empty one too, opened with on %i',
  (first) => {
    const object = { type: 'object', properties: { '': number, x: number } };
    const read = (name: string) =>
      readMarks(object, {}, [name], ['/a/', '/a/x'], first);
    expect(read('')).toEqual({ 0: [false, false], 1: [true, false] });
    expect(read('x')).toEqual({ 0: [false, false], 1: [false, true] });
  },
);
