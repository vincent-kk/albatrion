import { expect, it } from 'vitest';

import { startSceneRun } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/utils/startSceneRun';

import { step } from '../step';
import type { Write } from '../types';

/** Recursive object admitted by the preceding object's boolean field. */
const schema = {
  $ref: '#/$defs/link',
  $defs: {
    link: {
      type: 'object',
      properties: {
        again: { type: 'boolean' },
        next: {
          $ref: '#/$defs/link',
          controls: { active: '../again === true' },
        },
      },
    },
  },
};

/** The output shared by all histories that leave the recursive field without an accepted source. */
const output = { again: true, next: { again: true } };

/** Supply a source at the second occurrence of the recursive property. */
const withNext = (next: unknown) => ({
  again: true,
  next: { again: true, next },
});

/** Initial source and optional caller write for each public operation under test. */
const histories: readonly [string, unknown, Write | undefined][] = [
  [
    'writes undefined at the recursive address',
    output,
    { path: '/next/next', value: undefined },
  ],
  ['loads a nested undefined', withNext(undefined), undefined],
  [
    'writes a whole value with a nested undefined',
    output,
    { path: '', value: withNext(undefined) },
  ],
  [
    'writes a whole value with a non-nullable null',
    output,
    { path: '', value: withNext(null) },
  ],
  [
    'writes a whole value with a rejected scalar',
    output,
    { path: '', value: withNext('bad') },
  ],
];

it.each(histories)('%s', (_title, data, write) => {
  const { root, thrownErrors } = startSceneRun({ schema }, data);
  const loaded = step(schema, undefined, { kind: 'load', value: data });
  expect(thrownErrors).toEqual([]);
  expect(loaded.error).toBeUndefined();
  expect(root.outputValue).toStrictEqual(loaded.readings.get('')?.output);

  if (write) {
    const node = write.path === '' ? root : root.find(write.path);
    if (!node) throw new Error('Missing write target ' + write.path);
    node.setValue(write.value);
  }
  const reference = write ? step(schema, loaded.state, write) : loaded;
  expect(root.diagnostics.status).toBe('stable');
  expect(reference.error).toBeUndefined();
  expect(reference.readings.get('')?.output).toStrictEqual(output);
  expect(root.outputValue).toStrictEqual(output);

  const path = '/next/next';
  const node = root.find(path);
  const reading = reference.readings.get(path);
  expect(reading?.isLive).toBe(true);
  expect(node?.isActive).toBe(true);
  expect(node?.source).toStrictEqual(reading?.keptSource);
  expect(root.find('/next/next/next')).toBeNull();
  expect(reference.readings.get('/next/next/next')?.isLive ?? false).toBe(false);
});
