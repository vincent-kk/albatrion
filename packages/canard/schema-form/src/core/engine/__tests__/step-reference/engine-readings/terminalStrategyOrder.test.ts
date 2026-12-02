import { expect, it } from 'vitest';

import { startSceneRun } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/utils/startSceneRun';
import type { JSONSchema } from '@/schema-form/types';

import { play } from '../play';

it.each([false, true])(
  'keeps overlapping contrary flags a branch when the last vote is %s',
  (terminal) => {
    const schema = {
      type: 'object',
      options: { terminal: !terminal },
      properties: { n: { type: 'number', default: 3 } },
      allOf: [
        { options: { terminal: !terminal } },
        { options: { terminal } },
        { options: { omitEmpty: false } },
      ],
    } satisfies JSONSchema;
    const { root, thrownErrors } = startSceneRun({ schema }, { n: '2' });
    expect(thrownErrors).toEqual([]);
    expect(root.strategy).toBe('branch');
    const output = { n: 2 };
    expect(root.find('/n')).not.toBeNull();
    expect(root.outputValue).toEqual(output);
    const reference = play(schema, { n: '2' });
    expect(reference.readings.has('/n')).toBe(true);
    expect(reference.readings.get('')?.output).toEqual(output);
  },
);

it('keeps a gated veto a branch and switches an unopposed terminal vote', () => {
  const schema = {
    type: 'object',
    properties: { close: { type: 'boolean' } },
    allOf: [
      {
        controls: { active: '!./close' },
        properties: {
          p: {
            type: 'object',
            options: { terminal: false },
            properties: { n: { type: 'number' } },
          },
        },
      },
      {
        controls: { active: './close' },
        properties: {
          p: {
            type: 'object',
            options: { terminal: true },
            properties: { n: { type: 'number' } },
          },
        },
      },
    ],
  } satisfies JSONSchema;
  const { root } = startSceneRun({ schema }, { close: false, p: { n: '2' } });
  const host = root.find('/p');
  expect(host?.strategy).toBe('branch');
  expect(root.find('/p/n')?.value).toBe(2);
  root.find('/close')!.setValue(true);
  expect(root.find('/p')).toBe(host);
  expect(host?.strategy).toBe('terminal');
  expect(root.find('/p/n')).toBeNull();
  expect(root.outputValue).toEqual({ close: true, p: { n: 2 } });

  const vetoed = {
    ...schema,
    properties: {
      ...schema.properties,
      p: { type: 'object', options: { terminal: false } },
    },
  } satisfies JSONSchema;
  const data = { close: true, p: { n: '2' } };
  const mounted = startSceneRun({ schema: vetoed }, data).root;
  expect(mounted.find('/p')?.strategy).toBe('branch');
  expect(mounted.find('/p/n')?.value).toBe(2);
  expect(mounted.outputValue).toEqual({ close: true, p: { n: 2 } });
  const reference = play(vetoed, data);
  expect(reference.readings.get('/p')?.strategy).toBe('branch');
  expect(reference.readings.get('')?.output).toEqual(mounted.outputValue);
});

it.each([false, true])(
  'keeps conflicting holder and target votes a branch when the target says %s',
  (terminal) => {
    const schema = {
      type: 'object',
      properties: {
        bag: { $ref: '#/$defs/bag', options: { terminal: !terminal } },
      },
      $defs: {
        bag: {
          type: 'object',
          options: { terminal },
          properties: { n: { type: 'number' } },
        },
      },
    } satisfies JSONSchema;
    const data = { bag: { n: '2' } };
    const { root } = startSceneRun({ schema }, data);
    const output = { bag: { n: 2 } };
    expect(root.find('/bag')?.strategy).toBe('branch');
    expect(root.find('/bag/n')).not.toBeNull();
    expect(root.outputValue).toEqual(output);
    const reference = play(schema, data);
    expect(reference.readings.has('/bag/n')).toBe(true);
    expect(reference.readings.get('')?.output).toEqual(output);
  },
);
