import { expect, it } from 'vitest';

import { startSceneRun } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/utils/startSceneRun';
import { FormErrorCode } from '@/schema-form/errors';
import type { JSONSchema } from '@/schema-form/types';

import { play } from '../play';
import { step } from '../step';

const schema = {
  type: 'object',
  properties: { a: { type: 'string' }, b: { type: 'string' } },
  options: { virtual: { group: { fields: ['a', 'b'] } } },
} satisfies JSONSchema;

it.each([
  { name: 'short array', received: ['x'] },
  { name: 'long array', received: ['x', 'y', 'z'] },
  { name: 'object', received: { 0: 'x', 1: 'y' } },
  { name: 'null', received: null },
  { name: 'string', received: 'xy' },
])('rejects a $name before writing either virtual member', ({ received }) => {
  const initial = { a: 'left', b: 'right' };
  const { root, reports, thrownErrors } = startSceneRun({ schema }, initial);
  const group = root.find('/group');
  if (!group) throw new Error('Expected virtual group');
  const error = {
    code: FormErrorCode.InvalidVirtualNodeValues,
    details: { path: '/group', expected: 2, received },
  };
  expect(() => group.setValue(received)).toThrow(
    expect.objectContaining(error),
  );
  expect(root.outputValue).toEqual(initial);
  expect(group.value).toEqual(['left', 'right']);
  expect(thrownErrors).toEqual([]);
  expect(reports).toMatchObject([
    { code: error.code, path: '/group', origin: 'write' },
  ]);

  const loaded = play(schema, initial);
  expect(() =>
    step(schema, loaded.state, { path: '/group', value: received }),
  ).toThrow(expect.objectContaining(error));
  expect(loaded.readings.get('')?.output).toEqual(initial);
});
