import { describe, expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';

import type { AuthoredSchema } from '../foundations/types/jsonSchema';
import { ValidationMode } from '../foundations/types/state';
import { WriteOption } from '../foundations/types/value';

/*
 * The rules of one wave apply in rank order, so the higher one decides the address both name. Neither reaches a field that
 * was hidden when the wave began: it keeps its source and shows it again when it appears.
 */

const schema: AuthoredSchema = {
  type: 'object',
  properties: {
    on: { type: 'boolean' },
    o: {
      type: 'object',
      properties: {
        p: { type: 'string' },
        q: { type: 'string', controls: { active: '/on === true' } },
      },
    },
    parent: {
      type: 'string',
      controls: {
        inject: (value: unknown) =>
          typeof value === 'string'
            ? { '../o': { p: `${value}p`, q: `${value}q` } }
            : {},
      },
    },
    leaf: {
      type: 'string',
      controls: {
        inject: (value: unknown) =>
          typeof value === 'string' ? { '../o/q': `${value}leaf` } : {},
      },
    },
  },
};

const run = (mode: 'sequence' | 'batch' | 'merge', on: boolean) => {
  const root = nodeFromJSONSchema({
    jsonSchema: schema,
    defaultValue: { on, o: { p: 'p0', q: 'q0' } },
    validationMode: ValidationMode.None,
  });
  if (mode === 'merge')
    root.setValue({ parent: 'P', leaf: 'L' }, WriteOption.Merge);
  else {
    const calls = () => {
      root.find('/parent')!.setValue('P');
      root.find('/leaf')!.setValue('L');
    };
    if (mode === 'batch') root.batch(calls);
    else calls();
  }
  return root;
};

describe.each(['sequence', 'batch', 'merge'] as const)(
  'a whole write and a higher write to a child of the object (%s)',
  (mode) => {
    it('leave a child that was hidden before them as it was', () => {
      const root = run(mode, false);
      expect(root.value).toEqual({
        on: false,
        o: { p: 'Pp' },
        parent: 'P',
        leaf: 'L',
      });
      expect(root.inactiveValues).toEqual([{ path: '/o/q', value: 'q0' }]);
      root.find('/on')!.setValue(true);
      expect(root.find('/o')!.value).toEqual({ p: 'Pp', q: 'q0' });
    });

    it('give a child that shows the value of the higher one', () => {
      expect(run(mode, true).find('/o')!.value).toEqual({
        p: 'Pp',
        q: 'Lleaf',
      });
    });
  },
);

it('a whole write leaves every hidden child below it as it was, named or not', () => {
  const hidden = {
    type: 'string',
    controls: { active: '/on === true' },
  } as const;
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: {
        on: { type: 'boolean' },
        object: {
          type: 'object',
          properties: {
            y: hidden,
            nested: { type: 'object', properties: { q: hidden } },
          },
        },
        source: {
          type: 'boolean',
          controls: {
            inject: (value: unknown) =>
              value ? { '../object': { nested: { q: 'new' } } } : {},
          },
        },
      },
    },
    defaultValue: { on: false, object: { y: 'y0', nested: { q: 'q0' } } },
    validationMode: ValidationMode.None,
  });
  root.find('/source')!.setValue(true);
  expect(root.inactiveValues).toEqual([
    { path: '/object/y', value: 'y0' },
    { path: '/object/nested/q', value: 'q0' },
  ]);
  root.find('/on')!.setValue(true);
  expect(root.find('/object')!.value).toEqual({ y: 'y0', nested: { q: 'q0' } });
});

describe('a higher constituent winner overlaps a lower virtual group winner at the constituent address (WRITE-079)', () => {
  it('restores the starting value the lower group winner replaced', () => {
    const root = nodeFromJSONSchema({
      jsonSchema: {
        type: 'object',
        properties: {
          group_src: {
            type: 'string',
            controls: {
              inject: (value: unknown) =>
                typeof value === 'string' ? { '../group': ['ga', 'gb'] } : {},
            },
          },
          a: { type: 'string' },
          b: { type: 'string' },
          a_src: {
            type: 'string',
            controls: {
              inject: (value: unknown) =>
                typeof value === 'string' ? { '../a': 'a0' } : {},
            },
          },
        },
        options: { virtual: { group: { fields: ['a', 'b'] } } },
      },
      defaultValue: { a: 'a0', b: 'b0' },
      validationMode: ValidationMode.None,
    });
    root.setValue({ group_src: 'g', a_src: 's' }, WriteOption.Merge);
    expect(root.value).toMatchObject({ a: 'a0', b: 'gb' });
  });
});
