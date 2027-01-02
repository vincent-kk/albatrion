import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';

import type { AuthoredSchema } from '../foundations/types/jsonSchema';

const number = { type: 'number' } as const;
const ref = { $ref: '#/$defs/T' } as const;

it('requires the target and each local condition at a shared address', () => {
  const local = { ...ref, controls: { active: '/h === 1' } };
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: {
        a: number,
        h: number,
        left: local,
        right: ref,
        rows: { type: 'array', items: local },
        tuple: { type: 'array', prefixItems: [ref] },
      },
      $defs: { T: { ...number, default: 9, controls: { active: '/a === 1' } } },
    } as AuthoredSchema,
    defaultValue: { a: 0, h: 1, left: 4, right: 5, rows: [2], tuple: [3] } as never,
  });
  const values = () =>
    ['/left', '/right', '/rows/0', '/tuple/0'].map((path) => root.find(path)?.value);
  expect(values()).toEqual([undefined, undefined, undefined, undefined]);
  root.find('/a')!.setValue(1);
  expect(values()).toEqual([4, 5, 2, 3]);
  root.find('/h')!.setValue(0);
  expect(values()).toEqual([undefined, 5, undefined, 3]);
});

it.each(['visible', 'readOnly', 'disabled'] as const)(
  'combines %s expressions only at the place that supplies a second one',
  (key) => {
    const root = nodeFromJSONSchema({
      jsonSchema: {
        type: 'object',
        properties: {
          a: number,
          h: number,
          left: { ...ref, controls: { [key]: '/h === 1' } },
          right: ref,
        },
        $defs: { T: { ...number, controls: { [key]: '/a === 1' } } },
      } as AuthoredSchema,
      defaultValue: { a: 1, h: 0, left: 4, right: 5 } as never,
    });
    const flag = { visible: 'isVisible', readOnly: 'isReadOnly', disabled: 'isDisabled' } as const;
    const flags = () => ['/left', '/right'].map((path) => root.find(path)![flag[key]]);
    expect(flags()).toEqual([key !== 'visible', true]);
    root.find('/h')!.setValue(1);
    expect(flags()).toEqual([true, true]);
    root.find('/a')!.setValue(0);
    expect(flags()).toEqual([key !== 'visible', false]);
    root.find('/h')!.setValue(0);
    expect(flags()).toEqual([false, false]);
  },
);

it('shows the members of a virtual group beside a fixed reference that needs both flag expressions', () => {
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: {
        a: number,
        h: number,
        left: { ...ref, controls: { visible: '/h === 1' } },
        right: ref,
      },
      options: { virtual: { g: { fields: ['a', 'h'] } } },
      $defs: { T: { ...number, controls: { visible: '/a === 1' } } },
    } as AuthoredSchema,
    defaultValue: { a: 1, h: 0 } as never,
  });
  expect(root.find('/g')!.value).toEqual([1, 0]);
  root.find('/h')!.setValue(1);
  expect(root.find('/g')!.value).toEqual([1, 1]);
  expect(root.find('/left')!.isVisible).toBe(true);
});
