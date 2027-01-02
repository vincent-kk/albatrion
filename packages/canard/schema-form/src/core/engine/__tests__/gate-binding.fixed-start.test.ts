import { describe, expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import { createTestValidator } from '@/schema-form/core/__tests__/fixtures/createTestValidator';

import { isArrayNode } from '../../surface';
import { ValidationMode } from '../foundations/types/state';

/*
 * A condition reads the output as the options applied now show it. A branch whose option keeps an empty value in the
 * output therefore stays after a write that empties the value. A load starts without the options of a `then` branch, so
 * the same value loaded fresh does not select it.
 */

const validator = createTestValidator();

type ProbeRoot = ReturnType<typeof nodeFromJSONSchema>;

const mount = (schema: object, value: unknown): ProbeRoot =>
  nodeFromJSONSchema({
    jsonSchema: schema,
    defaultValue: value,
    validationMode: ValidationMode.None,
    validator,
  });

const minLengthAt = (root: ProbeRoot, path: string): unknown =>
  Reflect.get(Object(root.find(path)?.jsonSchema), 'minLength');

/** `then` turns off `c`'s default `omitEmpty`, so an empty `c` stays in the output and keeps `required: ['c']` true. */
const keepEmpty = {
  type: 'object',
  properties: { c: { type: 'string' }, g: { type: 'string' } },
  if: { required: ['c'] },
  then: {
    properties: {
      c: { options: { omitEmpty: false } },
      g: { minLength: 3 },
    },
  },
};

/** `then` stops the trailing trim, so a trailing empty item keeps `minItems: 2` true. */
const keepTrailing = {
  type: 'object',
  properties: {
    list: {
      type: 'array',
      items: { type: 'string' },
      options: { omitTrailingEmpty: true },
    },
    g: { type: 'string' },
  },
  if: { properties: { list: { minItems: 2 } }, required: ['list'] },
  then: {
    properties: {
      list: { options: { omitTrailingEmpty: false } },
      g: { minLength: 3 },
    },
  },
};

/** `then` keeps an empty object child in the output, so `required: ['o']` stays true. */
const keepEmptyObject = {
  type: 'object',
  properties: {
    o: { type: 'object', properties: { x: { type: 'string' } } },
    g: { type: 'string' },
  },
  if: { required: ['o'] },
  then: {
    properties: { o: { options: { omitEmpty: false } }, g: { minLength: 3 } },
  },
};

describe('a branch keeps itself through an option its condition reads, and a load starts without a then branch', () => {
  it('omitEmpty: an emptied c stays in the output, so then stays', () => {
    const root = mount(keepEmpty, { c: 'x', g: 'z' });
    expect(minLengthAt(root, '/g')).toBe(3);
    root.find('/c')?.setValue('');
    expect(minLengthAt(root, '/g')).toBe(3);
    expect(root.outputValue).toEqual({ c: '', g: 'z' });
    const fresh = mount(keepEmpty, { c: '', g: 'z' });
    expect(minLengthAt(fresh, '/g')).toBeUndefined();
    expect(fresh.outputValue).toEqual({ g: 'z' });
  });

  it('omitEmpty: the same write inside a batch with a write to g', () => {
    const root = mount(keepEmpty, { c: 'x', g: 'z' });
    root.batch(() => {
      root.find('/c')?.setValue('');
      root.find('/g')?.setValue('zz');
    });
    expect(minLengthAt(root, '/g')).toBe(3);
    expect(root.outputValue).toEqual({ c: '', g: 'zz' });
  });

  it('omitEmpty in array items: each item keeps its own branch, also after a later push', () => {
    const schema = {
      type: 'object',
      properties: { list: { type: 'array', items: keepEmpty } },
    };
    const root = mount(schema, {
      list: [
        { c: 'x', g: 'z' },
        { c: '', g: 'z' },
      ],
    });
    const list = root.find('/list');
    if (!isArrayNode(list))
      throw new Error('the scene needs the array at /list');
    root.find('/list/0/c')?.setValue('');
    list.push({ c: 'x', g: 'z' });
    expect(
      ['/list/0/g', '/list/1/g', '/list/2/g'].map((path) =>
        minLengthAt(root, path),
      ),
    ).toEqual([3, undefined, 3]);
    expect(root.outputValue).toEqual({
      list: [{ c: '', g: 'z' }, { g: 'z' }, { c: 'x', g: 'z' }],
    });
  });

  it('omitTrailingEmpty: an emptied last item stays in the output, so then stays', () => {
    const root = mount(keepTrailing, { list: ['a', 'b'], g: 'z' });
    expect(minLengthAt(root, '/g')).toBe(3);
    root.find('/list/1')?.setValue('');
    expect(minLengthAt(root, '/g')).toBe(3);
    expect(root.outputValue).toEqual({ list: ['a', ''], g: 'z' });
    const fresh = mount(keepTrailing, { list: ['a', ''], g: 'z' });
    expect(fresh.outputValue).toEqual({ list: ['a'], g: 'z' });
  });

  it('omitEmpty on an object child: an emptied object stays in the output, so then stays', () => {
    const root = mount(keepEmptyObject, { o: { x: 'x' }, g: 'z' });
    expect(minLengthAt(root, '/g')).toBe(3);
    root.find('/o/x')?.setValue(undefined);
    expect(minLengthAt(root, '/g')).toBe(3);
    expect(root.outputValue).toEqual({ o: {}, g: 'z' });
  });
});
