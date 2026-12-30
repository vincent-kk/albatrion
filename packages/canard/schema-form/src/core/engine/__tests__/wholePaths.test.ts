import { describe, expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import type { FieldNode } from '@/schema-form/core/surface';

import type { AuthoredSchema } from '../foundations/types/jsonSchema';

const NUMBER = { type: 'number' };
/** Takes a number while `on` is 1, and any value while it is not. */
const CONDITIONAL = { allOf: [{ ...NUMBER, controls: { active: '../on === 1' } }] };

/** Open a form whose field `p` holds a value, with more fields and pieces that read a path into it. */
const open = (p: object, value: unknown, properties: object, allOf: readonly object[] = []) =>
  nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: { on: NUMBER, p, ...properties },
      ...(allOf.length && { allOf }),
    } as AuthoredSchema,
    defaultValue: { on: 0, p: value } as never,
  }) as FieldNode;

/** The values are the answers of the Lean model; the table `whole-paths` holds the wide forms. */
describe('a path into a value that a field shows whole', () => {
  it.each([
    ['a leaf', CONDITIONAL, { k: 1 }, './p/k'],
    ['a leaf, two steps', CONDITIONAL, { k: { m: 1 } }, './p/k/m'],
    ['a leaf, a position', CONDITIONAL, [1], './p/0'],
    ['an object that shows a list', { properties: { x: NUMBER } }, [1], './p/0'],
    ['a list that shows an object', { items: NUMBER }, { k: 1 }, './p/k'],
    ['a list that shows an object with a position for a name', { items: NUMBER }, { 0: 1 }, './p/0'],
    ['an object with a field of the name', { properties: { 0: NUMBER } }, [1], './p/0'],
  ])('is read by a condition: %s', (_, p, value, path) => {
    const root = open(p, value, {}, [
      { controls: { active: `${path} === 1` }, properties: { r: { ...NUMBER, default: 7 } } },
    ]);
    expect(root.find('/r')?.value).toBe(7);
    root.find('/p')!.setValue('abc' as never);
    expect(root.find('/r')).toBeNull();
    root.find('/p')!.setValue(value as never);
    expect(root.find('/r')?.value).toBe(7);
  });

  it('wakes a formula when the part changes, and when a type begins and ceases to apply', () => {
    const root = open(CONDITIONAL, { k: 1 }, { d: { ...NUMBER, controls: { derived: '../p/k' } } });
    expect(root.find('/d')!.value).toBe(1);
    root.find('/p')!.setValue({ k: 2 } as never);
    expect(root.find('/d')!.value).toBe(2);
    root.find('/on')!.setValue(1 as never);
    expect(root.find('/p')!.value).toBeUndefined();
    root.find('/on')!.setValue(0 as never);
    root.find('/p')!.setValue({ k: 3 } as never);
    expect(root.find('/d')!.value).toBe(3);
  });
});

/** The model has no `watch` and no object without keys, so these follow from the rule of the conditions above. */
describe('what the model does not know', () => {
  it('gives a watch list the parts, and runs the formula again when one changes', () => {
    const root = open(CONDITIONAL, { k: 1, l: [5] }, {
      w: { ...NUMBER, controls: { derived: '../on', watch: ['../p/k', '../p/l/0'] } },
    });
    const field = root.find('/w')!;
    expect(field.watchValues).toEqual([1, 5]);
    field.setValue(23 as never);
    root.find('/p')!.setValue({ k: 1, l: [5], other: 1 } as never);
    expect(field.value).toBe(23);
    root.find('/p')!.setValue({ k: 1, l: [6] } as never);
    expect([field.value, field.watchValues]).toEqual([0, [1, 6]]);
    root.find('/p')!.setValue('abc' as never);
    expect(field.watchValues).toEqual([undefined, undefined]);
  });

  it.each([
    ['a leaf', CONDITIONAL],
    ['an object', { properties: { x: NUMBER } }],
    ['a list', { items: NUMBER }],
  ])('finds no part in a Date that %s shows', (_, p) => {
    const root = open(p, new Date(0), { w: { ...NUMBER, controls: { watch: ['../p/k', '../p/getTime'] } } });
    expect(root.find('/w')!.watchValues).toEqual([undefined, undefined]);
    root.find('/p')!.setValue({ k: 1 } as never);
    expect(root.find('/w')!.watchValues).toEqual([1, undefined]);
    root.find('/p')!.setValue(new Date(1) as never);
    expect(root.find('/w')!.watchValues).toEqual([undefined, undefined]);
  });
});
