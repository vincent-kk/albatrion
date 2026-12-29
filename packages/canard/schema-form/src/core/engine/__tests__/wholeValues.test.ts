import { describe, expect, it } from 'vitest';

import { nodeFromJSONSchema } from '../../../__tests__/fixtures/nodeFromJSONSchema';
import type { AuthoredSchema } from '../foundations/types/jsonSchema';

const number = { type: 'number' };
const object = { properties: { m: { ...number, default: 1 } } };
const list = { items: { ...number, default: 7 } };

/** Open a form with the field `p`, and read the kind of its node, its value and whether a field shows below it. */
const open = (p: object, load: object) => {
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: { a: number, p },
    } as AuthoredSchema,
    defaultValue: load as never,
  });
  const read = () => {
    const node = root.find('/p')!;
    const below = root.find('/p/m') ?? root.find('/p/0');
    return [node.type, node.value, below !== null, node.isMisfit];
  };
  const set = (path: string, value: unknown) =>
    root.find(path)!.setValue(value as never);
  return { root, read, set };
};

/** Every value is the answer of the Lean model; the table `untyped-containers` holds the wide forms. */
describe('an object or a list to which no type applies', () => {
  it('shows a value of another kind whole and none of its own fields', () => {
    const { read, set } = open(object, { p: 'abc' });
    expect(read()).toEqual(['object', 'abc', false, false]);
    for (const value of [5, true, null, [4]]) {
      set('/p', value);
      expect(read()).toEqual(['object', value, false, false]);
    }
    set('/p', { m: 3 });
    expect(read()).toEqual(['object', { m: 3 }, true, false]);
  });

  it('does the same for a list', () => {
    const { read, set } = open(list, { p: 'abc' });
    expect(read()).toEqual(['array', 'abc', false, false]);
    set('/p', { x: 3 });
    expect(read()).toEqual(['array', { x: 3 }, false, false]);
    set('/p', [4]);
    expect(read()).toEqual(['array', [4], true, false]);
  });

  it('reads the value under a stated type while that type applies, and gives it back after', () => {
    // A child with a default would fill the object, and its value would replace the text.
    const typed = {
      properties: { m: number },
      allOf: [{ type: 'object', controls: { active: '../a === 1' } }],
    };
    const { root, read, set } = open(typed, { a: 0, p: 'abc' });
    set('/a', 1);
    expect(root.find('/p')!.value).not.toBe('abc');
    expect(root.find('/p')!.isMisfit).toBe(true);
    set('/a', 0);
    expect(read().slice(0, 2)).toEqual(['object', 'abc']);
  });

  it('fills the object with a default when a stated type stops taking the text', () => {
    const typed = {
      ...object,
      allOf: [{ type: 'object', controls: { active: '../a === 1' } }],
    };
    const { read, set } = open(typed, { a: 0, p: 'abc' });
    set('/a', 1);
    expect(read()).toEqual(['object', { m: 1 }, true, false]);
    set('/a', 0);
    expect(read()).toEqual(['object', { m: 1 }, true, false]);
  });

  it('hands out a copy of a list that an object shows', () => {
    const given = { p: [4] };
    const { root, set } = open(object, given);
    (root.value as { p: unknown[] }).p.push(5);
    const written = [6];
    set('/p', written);
    (root.value as { p: unknown[] }).p.push(7);
    expect([given.p, written]).toEqual([[4], [6]]);
  });
});
