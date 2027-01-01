import { describe, expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import type { AuthoredSchema } from '@/schema-form/core/engine/foundations/types/jsonSchema';
import { type FieldNode, SetValueOption, setContext } from '@/schema-form/core/surface';

/**
 * One address takes several types, and the type that shows takes the next step of a path. The expected values are those of
 * the value that stands there, whatever is written first and whether the reader comes back to itself.
 */
type Json = Record<string, unknown>;
const number = { type: 'number' };
const object = (properties: Json) => ({ type: 'object', properties });
const list = (items: Json, more: Json = {}) => ({ type: 'array', items, ...more });

/** A type with a value for each of two numbers, which differ at every path below. */
interface Kind {
  readonly schema: Json;
  readonly give: (value: number) => unknown;
}
const NUMBER: Kind = { schema: number, give: (value) => value };
const LIST: Kind = { schema: list(number), give: (value) => [value] };
const TRIMMED: Kind = { ...LIST, schema: list(number, { options: { omitTrailingEmpty: true } }) };
const TUPLE: Kind = { ...LIST, schema: list({ type: 'string' }, { prefixItems: [number] }) };
const KEY_0: Kind = { schema: object({ 0: number }), give: (value) => ({ 0: value }) };
const NAME: Kind = { schema: object({ a: number }), give: (value) => ({ a: value }) };
const ROWS: Kind = { schema: list(object({ a: number })), give: (value) => [{ a: value }] };
const ROW_KEY_0: Kind = { schema: object({ 0: object({ a: number }) }), give: (value) => ({ 0: { a: value } }) };

/** The kinds of one address, with a path below it that a rule reads. */
const ADDRESSES: Record<string, readonly [path: string, kinds: readonly Kind[]]> = {
  'a number or a list': ['/0', [NUMBER, LIST]],
  'a number or a tuple': ['/0', [NUMBER, TUPLE]],
  'an object with the key 0 or a list': ['/0', [KEY_0, LIST]],
  'an object with the key 0 or a list that trims': ['/0', [KEY_0, TRIMMED]],
  'an object with the key 0 or a tuple': ['/0', [KEY_0, TUPLE]],
  'an object without the key 0 or a list': ['/0', [NAME, LIST]],
  'a number, an object with the key 0 or a list': ['/0', [NUMBER, KEY_0, TRIMMED]],
  'a number or an object': ['/a', [NUMBER, NAME]],
  'a number, an object or a list': ['/a', [NUMBER, NAME, LIST]],
  'a number or a list of objects': ['/0/a', [NUMBER, ROWS]],
  'an object of objects or a list of objects': ['/0/a', [ROW_KEY_0, ROWS]],
};

/** Every order of a list. */
const permute = <Entry>(entries: readonly Entry[]): Entry[][] =>
  entries.length < 2
    ? [[...entries]]
    : entries.flatMap((entry, index) =>
        permute(entries.filter((_, at) => at !== index)).map((rest) => [entry, ...rest]),
      );

/** What a rule can do with a path: calculate, decide, wait. It can also read the whole address, or the context. */
const createRules = (up: string, path: string): Json => ({
  d: { ...number, controls: { derived: `${up}r${path} + 1` } },
  x: { ...number, controls: { active: `${up}r${path} === 3` } },
  w: { ...number, controls: { derived: '8', watch: [`${up}r${path}`] } },
  e: { type: 'string', controls: { derived: `JSON.stringify(${up}r)` } },
  c: { ...number, controls: { derived: `((${up}@) || { step: 0 }).step` } },
  cw: { ...number, controls: { derived: '2', watch: [`${up}@`] } },
});
const SUPPLIED = { x: 1, w: 99, cw: 88 };

/** Where the rules stand, with the climb from there to the object around `r`. */
interface Place {
  readonly at: string;
  readonly up: string;
  /** Lay out the form from the rules and the pieces that give `r` its types. */
  readonly declare: (rules: Json, pieces: { readonly allOf: Json[] }) => Json;
  /** The data the form opens with, with what the object around `r` holds. */
  readonly give: (holder: Json) => Json;
  /** That object where it is not the root of the form, below which alone `@` is the context. */
  readonly around?: string;
}
const use = { $ref: '#/$defs/K' };
const next = { ...use, controls: { active: '../more === 1' } };
const repeatedRow = (rules: Json, pieces: object): Json => ({
  ...object({ k: number, rows: list(use) }),
  ...pieces,
  $defs: { K: object({ ...rules, rows: list(use) }) },
});
const repeatedProperty = (rules: Json, pieces: object): Json => ({
  ...object({ k: number, z: use }),
  ...pieces,
  $defs: { K: object({ ...rules, more: number, next }) },
});
const PLACES: Record<string, Place> = {
  'beside the address': {
    at: '',
    up: '../',
    declare: (rules, pieces) => ({ ...object({ k: number, ...rules }), ...pieces }),
    give: (around) => ({ ...around, ...SUPPLIED }),
  },
  'in a row': {
    at: '/rows/0',
    up: '../../../',
    declare: (rules, pieces) => ({ ...object({ k: number, rows: list(object(rules)) }), ...pieces }),
    give: (around) => ({ ...around, rows: [SUPPLIED] }),
  },
  'in a repeated row': {
    at: '/rows/0',
    up: '../../../',
    declare: repeatedRow,
    give: (around) => ({ ...around, rows: [SUPPLIED] }),
  },
  'in a repeated row of a row': {
    at: '/rows/0/rows/0',
    up: '../../../../../',
    declare: repeatedRow,
    give: (around) => ({ ...around, rows: [{ rows: [SUPPLIED] }] }),
  },
  'in a repeated property': {
    at: '/z',
    up: '../../',
    declare: repeatedProperty,
    give: (around) => ({ ...around, z: SUPPLIED }),
  },
  'in a repeated property of a property': {
    at: '/z/next',
    up: '../../../',
    declare: repeatedProperty,
    give: (around) => ({ ...around, z: { more: 1, next: SUPPLIED } }),
  },
  'to the level above, in a repeated row': {
    at: '/rows/0/rows/0',
    up: '../../../',
    declare: (rules, pieces) => ({
      ...object({ rows: list(use) }),
      $defs: { K: { ...object({ k: number, ...rules, rows: list(use) }), ...pieces } },
    }),
    give: (around) => ({ rows: [{ ...around, rows: [SUPPLIED] }] }),
    around: '/rows/0',
  },
  'to the level above, in a repeated property': {
    at: '/z/next',
    up: '../../',
    declare: (rules, pieces) => ({
      ...object({ z: use }),
      $defs: { K: { ...object({ k: number, ...rules, more: number, next }), ...pieces } },
    }),
    give: (around) => ({ z: { ...around, more: 1, next: SUPPLIED } }),
    around: '/z',
  },
  'from outside into a row': {
    at: '',
    up: '/rows/0/',
    declare: (rules, pieces) => object({ ...rules, rows: list({ ...object({ k: number }), ...pieces }) }),
    give: (around) => ({ ...SUPPLIED, rows: [around] }),
    around: '/rows/0',
  },
  'from outside into a repeated property': {
    at: '',
    up: '/z/next/',
    declare: (rules, pieces) => ({
      ...object({ ...rules, z: use }),
      $defs: { K: { ...object({ k: number, more: number, next }), ...pieces } },
    }),
    give: (around) => ({ ...SUPPLIED, z: { more: 1, next: around } }),
    around: '/z/next',
  },
};

/** Follow the path in a value: a name in an object, a position in a list. */
const readPath = (value: unknown, path: string): number | undefined =>
  path
    .split('/')
    .slice(1)
    .reduce<unknown>((part, step) => (typeof part === 'object' ? (part as Json)[step] : undefined), value) as
    | number
    | undefined;

describe.each(Object.entries(PLACES))('a path %s', (_, { at, up, declare, give, around }) => {
  it.each(Object.entries(ADDRESSES))('follows the type that shows: %s', (__, [path, kinds]) => {
    for (const order of permute(kinds)) {
      const allOf = order.map((kind) => ({
        controls: { active: `./k === ${kinds.indexOf(kind)}` },
        properties: { r: kind.schema },
      }));
      const jsonSchema = declare(createRules(up, path), { allOf }) as AuthoredSchema;
      for (const [first, kind] of kinds.entries()) {
        let held = kind.give(3);
        const root = nodeFromJSONSchema({
          jsonSchema,
          defaultValue: give({ k: first, r: held }) as never,
          context: { step: 7 },
        }) as FieldNode;
        const holder = around ? root.find(around)! : root;
        const expected: Json = { ...SUPPLIED, d: undefined, c: around ? 0 : 7 };
        const check = (step: string) => {
          const shown = readPath(held, path);
          // Where the path has no value the formula gives no number and writes nothing.
          if (shown !== undefined) expected.d = shown + 1;
          if (held !== undefined) expected.e = JSON.stringify(held);
          expected.x = shown === 3 ? 1 : undefined;
          const read = Object.fromEntries(
            ['d', 'x', 'w', 'e', 'c', 'cw'].map((name) => [name, root.find(`${at}/${name}`)?.value]),
          );
          expect(read, `${step}, ${JSON.stringify(jsonSchema)}, ${JSON.stringify(held)}`).toEqual(expected);
        };
        const write = (k: number, value: unknown) => {
          if (readPath(value, path) !== readPath(held, path)) expected.w = 8;
          held = value;
          holder.setValue({ k, ...(value !== undefined && { r: value }) } as never, SetValueOption.Merge);
        };
        check('mount');
        write(first, kind.give(7));
        check('write');
        setContext(root, { step: 8 });
        if (!around) Object.assign(expected, { c: 8, cw: 2 });
        check('context');
        for (const [other, { give: giveOther }] of kinds.entries()) {
          if (other === first) continue;
          write(other, giveOther(5));
          check('turn');
          write(other, giveOther(3));
          check('write after a turn');
          write(first, kind.give(3));
          check('turn back');
          write(first, kind.give(7));
          check('write after a turn back');
        }
        // The value leaves with the last piece. A new one is a key of the object around, and it alone tells what the step means.
        write(kinds.length, undefined);
        check('no field');
        for (const { give: giveAny } of kinds) {
          write(kinds.length, giveAny(5));
          check('a value without a field');
          write(kinds.length, giveAny(3));
          check('another value without a field');
        }
        write(first, kind.give(7));
        check('field again');
      }
    }
  });
});
