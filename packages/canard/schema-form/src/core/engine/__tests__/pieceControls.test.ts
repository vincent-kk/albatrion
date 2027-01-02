import { describe, expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import { type FieldNode, SetValueOption } from '@/schema-form/core/surface';
import { FormErrorCode } from '@/schema-form/errors';

import type { AuthoredSchema } from '../foundations/types/jsonSchema';

const number = { type: 'number' };
/** What a fragment states, and when it applies. */
type Piece = Readonly<Record<string, unknown>> & { readonly controls: object };
const when = (on: number, { controls, ...piece }: Piece): Piece => ({
  ...piece,
  controls: { ...controls, active: `/on === ${on}` },
});
const mount = (schema: object, defaultValue: object): FieldNode =>
  nodeFromJSONSchema({
    jsonSchema: { type: 'object', ...schema } as AuthoredSchema,
    defaultValue: defaultValue as never,
  }) as FieldNode;
/** Write a fragment out, or by a reference to a definition of its own. */
const spell = (pieces: readonly Piece[], isReference: boolean) => {
  const names = pieces.map((_, index) => `D${index}`);
  return {
    pieces: isReference ? names.map((name) => ({ $ref: `#/$defs/${name}` })) : pieces,
    $defs: Object.fromEntries(names.map((name, index) => [name, pieces[index]])),
  };
};
const spellings = [
  ['written out', false],
  ['by a reference', true],
] as const;

describe.each(spellings)('the controls of a fragment %s', (_, isReference) => {
  it('run the handler of the last fragment that applies, and of the field while none does', () => {
    const write = (value: number) => ({ controls: { inject: () => ({ '/out': value }) } });
    const { pieces, $defs } = spell([when(1, write(1)), when(2, write(2))], isReference);
    const root = mount(
      {
        properties: { on: number, out: number, p: { ...number, ...write(0), allOf: pieces } },
        $defs,
      },
      { on: 0, p: 1 },
    );
    const read = (on: number, p: number) => {
      root.setValue({ on, p }, SetValueOption.Merge);
      return root.find('/out')!.value;
    };
    expect(root.find('/out')!.value).toBe(0);
    expect([read(1, 2), read(2, 3), read(0, 4)]).toEqual([1, 2, 0]);
  });

  /** Where the field stands: the form around it, a value, and its address. */
  const HOSTS: Readonly<Record<string, (field: object) => [object, object, string]>> = {
    'a number': (field) => [{ properties: { p: { ...number, ...field } } }, { p: 1 }, '/p'],
    'an object': (field) => [
      { properties: { p: { type: 'object', properties: { m: number }, ...field } } },
      { p: { m: 1 } },
      '/p',
    ],
    'a row': (field) => [
      { properties: { p: { type: 'array', items: { ...number, ...field } } } },
      { p: [1, 2] },
      '/p/1',
    ],
    'the root': (field) => [field, {}, ''],
  };
  it.each(Object.entries(HOSTS))(
    'give %s the watch list it has with the same list of its own',
    (_host, place) => {
      const watch = (...paths: string[]) => ({ controls: { watch: paths } });
      const { pieces, $defs } = spell(
        [when(1, watch('/a')), when(2, watch('/b', '/a')), when(3, watch())],
        isReference,
      );
      const open = (field: object) => {
        const [form, value, address] = place(field);
        const { properties, ...rest } = form as { properties?: object };
        const root = mount(
          { ...rest, properties: { on: number, a: number, b: number, ...properties }, $defs },
          { on: 0, a: 5, b: 6, ...value },
        );
        return (values: object) => {
          root.setValue(values, SetValueOption.Merge);
          return root.find(address)!.watchValues;
        };
      };
      const read = open({ ...watch('/b'), allOf: pieces });
      for (const [on, own, expected] of [
        [0, watch('/b'), [7]],
        [1, watch('/a'), [5]],
        [2, watch('/b', '/a'), [7, 5]],
        [3, watch(), []],
      ] as const) {
        const values = { on, b: 7 };
        expect(read(values)).toStrictEqual(expected);
        expect(open(own)(values)).toStrictEqual(expected);
      }
    },
  );

  it('do not run a formula when only the watch list changes, and run it for the new list', () => {
    const derived = { derived: '/s + 1', watch: ['/a'] };
    const { pieces, $defs } = spell([when(1, { controls: { watch: ['/b'] } })], isReference);
    const root = mount(
      {
        properties: { on: number, s: number, a: number, b: number, p: { ...number, controls: derived, allOf: pieces } },
        $defs,
      },
      { on: 0, s: 1, a: 1, b: 1 },
    );
    const p = root.find('/p')!;
    p.setValue(9);
    root.find('/on')!.setValue(1);
    root.find('/a')!.setValue(2);
    expect(p.value).toBe(9);
    root.find('/b')!.setValue(2);
    expect(p.value).toBe(2);
  });

  it('count for nothing in an alternative that nothing chooses', () => {
    const controls = { watch: ['/b'], inject: () => ({ '/b': 9 }) };
    const { pieces, $defs } = spell([{ controls }], isReference);
    const root = mount(
      {
        properties: { a: number, b: number, p: { ...number, controls: { watch: ['/a'] }, oneOf: [...pieces, {}] } },
        $defs,
      },
      { a: 5, b: 6, p: 1 },
    );
    root.find('/p')!.setValue(2);
    expect(root.find('/p')!.watchValues).toStrictEqual([5]);
    expect(root.find('/b')!.value).toBe(6);
  });

  it('select the branches written in the same fragment by the tag it names', () => {
    const branch = (kind: number, name: string) => ({
      properties: { kind: { ...number, const: kind }, [name]: { ...number, default: kind + 2 } },
    });
    const tagged = (...names: [string, string]) => ({
      controls: { discriminator: 'kind' },
      oneOf: [branch(1, names[0]), branch(2, names[1])],
    });
    const { pieces, $defs } = spell(
      [when(1, tagged('x', 'y')), when(2, tagged('w', 'z'))],
      isReference,
    );
    const root = mount({ properties: { on: number }, allOf: pieces, $defs }, {});
    const read = (on: number, kind: number) => {
      root.setValue({ on, kind });
      return root.value;
    };
    expect(read(1, 1)).toEqual({ on: 1, kind: 1, x: 3 });
    expect(read(1, 2)).toEqual({ on: 1, kind: 2, y: 4 });
    expect(read(2, 1)).toEqual({ on: 2, kind: 1, w: 3 });
    expect(read(2, 2)).toEqual({ on: 2, kind: 2, z: 4 });
    expect(read(2, 3)).toEqual({ on: 2, kind: 3 });
  });

  it('give the children they address what the controls of the field do, and refuse the same', () => {
    const spellBoth = (controls: object) => {
      const { pieces, $defs } = spell([{ controls }], isReference);
      const properties = { m: number };
      const open = (field: object) => () => mount({ properties, ...field, $defs }, {});
      return [open({ controls }), open({ allOf: pieces })];
    };
    const entry = (controls: object) => ({ fields: [{ targets: ['m'], controls }] });
    for (const open of spellBoth(entry({ default: 5 })))
      expect(open().value).toEqual({ m: 5 });
    for (const open of spellBoth(entry({ inject: () => ({}) })))
      expect(open).toThrow(expect.objectContaining({ code: FormErrorCode.UnknownGroupKey }));
  });
});
