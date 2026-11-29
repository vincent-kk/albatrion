import { assert, expect, it, vi } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import * as pointer from '@/schema-form/helpers/jsonPointer';

import { applyFormErrors } from '../applyFormErrors';

/** Mounted external-error recipients used by the provider during a form commit. */
const makeRoot = () =>
  nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: {
        a: { type: 'string' },
        b: { type: 'string' },
        retired: { type: 'string' },
      },
    },
    deferMountValidation: true,
  });

it('resolves repeated field paths once, keeps issue order and clears retired recipients', () => {
  const root = makeRoot();
  const a = root.find('/a');
  const b = root.find('/b');
  const retired = root.find('/retired');
  assert.isNotNull(a);
  assert.isNotNull(b);
  assert.isNotNull(retired);
  const previous = [
    { dataPath: '/retired', message: 'old' },
    { dataPath: '/a', message: 'replaced' },
  ];
  const errors = [
    { dataPath: '/a', message: 'first' },
    { dataPath: '/b', message: 'second' },
    { dataPath: '/a', message: 'third' },
    { dataPath: '/missing', message: 'unmatched' },
    { dataPath: '', message: 'root' },
  ];
  applyFormErrors(root, previous);
  const parse = vi.spyOn(pointer, 'parsePointerSegments');
  applyFormErrors(root, errors, previous);
  const walked = parse.mock.calls.map(([path]) => path);
  parse.mockRestore();

  expect(walked).toEqual(['/a', '/b', '/missing', '', '/missing', '']);
  expect(root.errors).toBe(errors);
  expect(root.nestedValueErrors).toEqual([errors[3]]);
  expect(a.errors).toEqual([errors[0], errors[2]]);
  expect(b.errors).toEqual([errors[1]]);
  expect(retired.errors).toEqual([]);
});

it.each([
  ['null', null],
  ['an object', { dataPath: '/a', message: 'outside a list' }],
])('178C-01 reads %s as an empty errors prop like 0.16.0', (_label, errors) => {
  const root = makeRoot();
  Reflect.apply(applyFormErrors, undefined, [root, errors]);
  expect(root.errors).toEqual([]);
  expect(root.find('/a')?.errors).toEqual([]);
});

it('178C-01 reads a null previous list as empty', () => {
  const root = makeRoot();
  const issue = { dataPath: '/a', message: 'first' };
  Reflect.apply(applyFormErrors, undefined, [root, [issue], null]);
  expect(root.errors).toEqual([issue]);
  expect(root.find('/a')?.errors).toEqual([issue]);
});
