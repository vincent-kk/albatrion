import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import type { FieldNode } from '@/schema-form/core/surface';

const number = { type: 'number' };
const FORMS = {
  object: { type: 'object', properties: { x: number } },
  list: { type: 'array', items: number },
  both: { type: ['object', 'array'], properties: { x: number }, items: number },
} as const;

type Props = Parameters<typeof nodeFromJSONSchema>[0];
/** Open a form, without data unless some is given. */
const open = (jsonSchema: object, defaultValue?: unknown) =>
  nodeFromJSONSchema({ jsonSchema, defaultValue } as unknown as Props) as unknown as FieldNode;
/** Give the form itself a value of any kind. */
const give = (root: FieldNode, value: unknown) => root.setValue(value as never);
const read = (root: FieldNode) => [root.value, root.outputValue];

it.each([
  ['object', {}, { x: 1 }],
  ['list', [], [1]],
  ['both', {}, { x: 1 }],
  ['both', {}, [1]],
] as const)(
  'has a value of its own until its data is taken away: %s, %j, %j',
  (name, empty, data) => {
    const root = open(FORMS[name]);
    expect(read(root)).toEqual([empty, empty]);
    // There was nothing to take away.
    give(root, undefined);
    expect(read(root)).toEqual([empty, empty]);
    give(root, data);
    expect(read(root)).toEqual([data, data]);
    give(root, undefined);
    expect(read(root)).toEqual([undefined, undefined]);
    give(root, data);
    expect(read(root)).toEqual([data, data]);
  },
);

it('loses the value that a field below it gave as well, and gets one back from it', () => {
  const root = open(FORMS.object);
  root.find('/x')?.setValue(1 as never);
  give(root, undefined);
  expect(read(root)).toEqual([undefined, undefined]);
  root.find('/x')?.setValue(2 as never);
  expect(read(root)).toEqual([{ x: 2 }, { x: 2 }]);
});

it('starts over without data when it is reset to none', () => {
  const root = open(FORMS.object);
  give(root, { x: 1 });
  give(root, undefined);
  root.resetSubtree();
  expect(read(root)).toEqual([{}, {}]);
  const given = open(FORMS.object, { x: 3 });
  give(given, undefined);
  expect(read(given)).toEqual([undefined, undefined]);
  given.resetSubtree();
  expect(read(given)).toEqual([{ x: 3 }, { x: 3 }]);
});
