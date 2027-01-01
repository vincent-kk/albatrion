import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import { createTestValidator } from '@/schema-form/core/__tests__/fixtures/createTestValidator';
import { FieldNodeEventType } from '@/schema-form/core/surface';

import type { AuthoredSchema } from '../foundations/types/jsonSchema';

const number = { type: 'number' };

it.each(['../../a', '../a'])(
  'uses the host depth when reading %s for flags, a formula and its watch',
  (path) => {
    const above = path === '../../a';
    const check = path + ' === 1';
    const root = nodeFromJSONSchema({
      jsonSchema: {
        type: 'object',
        properties: {
          a: number,
          b: number,
          field: {
            ...number,
            controls: { watch: [path], derived: '/b + 1' },
          },
          flag: {
            ...number,
            controls: { visible: check, readOnly: check, disabled: check },
          },
          shown: { ...number, default: 7, controls: { active: check } },
          computed: { ...number, controls: { derived: path + ' + 1' } },
        },
      } as AuthoredSchema,
      defaultValue: { a: 1, b: 2, field: 9 } as never,
    });
    const field = root.find('/field')!;
    const flag = root.find('/flag')!;
    const revision = () =>
      field.revision(FieldNodeEventType.UpdateControlledProperties);
    const before = revision();
    expect.soft(field.watchValues).toStrictEqual([above ? undefined : 1]);
    expect.soft(flag.isVisible).toBe(!above);
    expect.soft(flag.isReadOnly).toBe(!above);
    expect.soft(flag.isDisabled).toBe(!above);
    expect.soft(root.find('/shown')?.value).toBe(above ? undefined : 7);
    expect.soft(root.find('/computed')!.value).toBe(above ? undefined : 2);
    expect.soft(field.find(path)).toBe(above ? null : root.find('/a'));
    root.find('/a')!.setValue(5);
    expect.soft(field.watchValues).toStrictEqual([above ? undefined : 5]);
    expect.soft(revision() > before).toBe(!above);
    expect.soft(field.value).toBe(above ? 9 : 3);
  },
);

it('keeps the other writes of a handler whose first target climbs past the root', () => {
  const reports: unknown[] = [];
  const root = nodeFromJSONSchema({
    validator: createTestValidator(),
    errorReporter: { hasConsumer: () => true, report: (report) => reports.push(report) },
    jsonSchema: {
      type: 'object',
      properties: {
        a: number,
        b: number,
        y: {
          ...number,
          controls: { inject: () => ({ '../../a': 7, '../b': 2 }) },
        },
      },
    } as AuthoredSchema,
    defaultValue: { a: 1, y: 3 } as never,
  });
  root.find('/y')!.setValue(4);
  expect(root.outputValue).toEqual({ a: 1, b: 2, y: 4 });
  expect(reports).toEqual([]);
});

it('keeps a missing argument in watch order and distinguishes absolute and escaped names', () => {
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: {
        a: number,
        field: { ...number, controls: { watch: ['../../a', '../a', '/../a', '../%2E%2E/a'] } },
      },
    } as AuthoredSchema,
    defaultValue: { a: 1, '..': { a: 7 } } as never,
  });
  expect(root.find('/field')!.watchValues).toStrictEqual([undefined, 1, 1, 7]);
});

it('resolves a recursive property from the occurrence even when its first climb has no ancestor', () => {
  const node = { $ref: '#/$defs/N' };
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: { a: number, t: node },
      $defs: {
        N: {
          type: ['object', 'null'],
          properties: {
            a: number,
            n: node,
            d: { ...number, controls: { derived: '../../../a + 1', watch: ['../../../a'] } },
          },
        },
      },
    } as AuthoredSchema,
    defaultValue: { a: 2, t: { a: 3, n: { a: 4, n: { a: 5, n: null } } } } as never,
  });
  const read = () =>
    ['/t/d', '/t/n/d', '/t/n/n/d'].map((path) => {
      const field = root.find(path)!;
      return [field.value, field.watchValues?.[0]];
    });
  expect(read()).toEqual([[undefined, undefined], [3, 2], [4, 3]]);
  root.find('/a')!.setValue(5);
  expect(read()).toEqual([[undefined, undefined], [6, 5], [4, 3]]);
});

it('keeps a watch on the missing parent of the root separate from the root itself', () => {
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      controls: { watch: ['..', '#'] },
      properties: { a: number },
    } as AuthoredSchema,
    defaultValue: { a: 1 } as never,
  });
  expect(root.watchValues).toStrictEqual([undefined, { a: 1 }]);
});
