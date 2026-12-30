import { describe, expect, it } from 'vitest';

import { OPERATION_REPORT_TYPE_CONFLICT } from '../../../../structures/contract/constants/outcome';
import type { OperationInput } from '../../../../structures/contract/types/calculator';
import { compileForm } from '../../operate/utils/__tests__/fixtures/createEngineState';
import { mount, NUMBER, run } from '../../operate/utils/__tests__/fixtures/drawnInputs';

/**
 * Failures come in the order the declarations are written, as if every use of a shared definition were written out at its
 * place. The expected orders below are read off the schemas by hand.
 */
type Json = Record<string, unknown>;
const object = (properties: Json, more: Json = {}): Json => ({
  type: 'object',
  properties,
  ...more,
});
const list = (items: Json): Json => ({ type: 'array', items });
const use = (name: string): Json => ({ $ref: '#/$defs/' + name });

/** A control that throws while `go` is 1, or while its own field is. */
const THROWING: Record<string, Json> = {
  'a formula': { derived: '#/go === 1 ? JSON.parse("{") : 0' },
  'a presentation rule': { visible: '#/go === 1 ? JSON.parse("{") : true' },
  'a condition': { active: '#/go === 1 ? JSON.parse("{") : true' },
  'a handler': {
    inject: (value: unknown) => {
      if (value === 1) throw new Error('inject');
    },
  },
};

/** Put the definitions in the place of their uses, a recursive one as deep as the value goes. */
function writeOut(schema: unknown, definitions: Json, depth = 2): unknown {
  if (Array.isArray(schema))
    return schema.map((item) => writeOut(item, definitions, depth));
  if (typeof schema !== 'object' || schema === null) return schema;
  const { $ref, ...rest } = schema as Json;
  if (typeof $ref === 'string')
    return depth === 0
      ? { type: 'object' }
      : {
          ...(writeOut(definitions[$ref.split('/').at(-1)!], definitions, depth - 1) as Json),
          ...rest,
        };
  return Object.fromEntries(
    Object.entries(rest).map(([key, value]) => [key, writeOut(value, definitions, depth)]),
  );
}

/** The same value with every number 0. */
const clear = (value: unknown): unknown =>
  Array.isArray(value)
    ? value.map(clear)
    : typeof value === 'object'
      ? Object.fromEntries(Object.entries(value!).map(([key, member]) => [key, clear(member)]))
      : typeof value === 'number'
        ? 0
        : value;

/**
 * Open a form with every number 0, let its rules throw, and list where they did.
 * @param schema - The form.
 * @param value - The value with every number 1.
 * @param name - The field to write, which every expression reads; undefined to write the whole value, as a handler needs
 *   that looks at the value of its own field.
 */
function listFailures(schema: Json, value: Json, name?: string): string[] {
  const form = mount(compileForm(schema as Parameters<typeof compileForm>[0]), clear(value));
  const outcome = run(form, {
    kind: 'write',
    origin: 'call',
    mode: 'replace',
    target: { segments: name === undefined ? [] : [name] },
    value: name === undefined ? value : value[name],
  } satisfies OperationInput);
  if (outcome.kind !== 'settled') throw new Error(outcome.kind);
  return outcome.reports.flatMap((report) => ('host' in report ? [report.host.path] : []));
}

/** Every address once, at its last place: where both pieces apply, a flag or a condition can be told for each of them. */
const keepLast = (paths: string[]): string[] =>
  paths.filter((path, index) => paths.lastIndexOf(path) === index);

/** A level of a recursion: `s` before what opens the next one, `f` behind it. */
const level = (s: Json, next: Json): Json => object({ more: { type: 'boolean' }, s, ...next, f: s });
/** What opens a level: a list, or a property that shows while the level around it says so. */
const below = (schema: Json, name: string): Json =>
  name === 'rows' ? list(schema) : { ...schema, controls: { active: '../more === true' } };

/**
 * Open a recursion as deep as asked.
 * @param path - The address of the outermost level.
 * @param names - The name each level opens the next one by, in turn; `rows` is a list, of one row.
 * @returns The levels written out, their value, and the addresses of their fields as they are written: down with `s`, back
 *   up with `f`.
 */
function openLevels(s: Json, path: string, names: string[], levels: number): { schema: Json; value: Json; order: string[] } {
  if (levels === 1) return { schema: level(s, {}), value: { s: 1, f: 1 }, order: [path + '/s', path + '/f'] };
  const [name, ...others] = names;
  const isList = name === 'rows';
  const inner = openLevels(s, path + '/' + name + (isList ? '/0' : ''), [...others, name], levels - 1);
  return {
    schema: level(s, { [name]: below(inner.schema, name) }),
    value: { more: !isList, s: 1, [name]: isList ? [inner.value] : inner.value, f: 1 },
    order: [path + '/s', ...inner.order, path + '/f'],
  };
}

describe.each(Object.entries(THROWING))('%s that throws', (_, controls) => {
  const s = { ...NUMBER, controls };
  const forms: Record<string, [properties: Json, definitions: Json, value: object, order: string[]]> = {
    'two uses with a field between': [
      { z: use('D'), m: s, a: use('D') },
      { D: object({ s }) },
      { z: { s: 1 }, m: 1, a: { s: 1 } },
      ['/z/s', '/m', '/a/s'],
    ],
    'the rows of two lists with a field between': [
      { z: list(use('D')), m: s, a: list(use('D')) },
      { D: object({ s, t: s }) },
      { z: [{ s: 1, t: 1 }, { s: 1, t: 1 }], m: 1, a: [{ s: 1, t: 1 }] },
      ['/z/0/s', '/z/1/s', '/z/0/t', '/z/1/t', '/m', '/a/0/s', '/a/0/t'],
    ],
    'a definition used in another one that is used twice': [
      { z: use('O'), m: s, a: use('O') },
      { D: object({ s }), O: object({ k: use('D'), n: s, h: use('D') }) },
      { z: { k: { s: 1 }, n: 1, h: { s: 1 } }, m: 1, a: { k: { s: 1 }, n: 1, h: { s: 1 } } },
      ['/z/k/s', '/z/n', '/z/h/s', '/m', '/a/k/s', '/a/n', '/a/h/s'],
    ],
    'a recursive definition with a field behind the next level': [
      { z: use('N'), m: s },
      {
        N: object({
          more: { type: 'boolean' },
          s,
          next: { ...use('N'), controls: { active: '../more === true' } },
          f: s,
        }),
      },
      { z: { more: true, s: 1, next: { s: 1, f: 1 }, f: 1 }, m: 1 },
      ['/z/s', '/z/next/s', '/z/next/f', '/z/f', '/m'],
    ],
  };
  it.each(Object.entries(forms))('is reported in the written order: %s', (__, [properties, definitions, value, order]) => {
    const schema = object({ go: NUMBER, ...properties });
    const given = { go: 1, ...value };
    const name = 'inject' in controls ? undefined : 'go';
    expect(listFailures(writeOut(schema, definitions) as Json, given, name)).toEqual(order);
    expect(listFailures({ ...schema, $defs: definitions }, given, name)).toEqual(order);
  });

  const both = { N: level(s, { next: below(use('N'), 'next'), rows: list(use('N')) }) };
  /** Definitions that come back to themselves, with the names that open the next level, in turn. */
  const recursions: Record<string, [definitions: Json, names: string[]]> = {
    'a property': [{ N: level(s, { next: below(use('N'), 'next') }) }, ['next']],
    'a list': [{ N: level(s, { rows: list(use('N')) }) }, ['rows']],
    'a property and a list in turn': [both, ['next', 'rows']],
    'a list and a property in turn': [both, ['rows', 'next']],
    'two definitions in a ring': [
      { N: level(s, { b: below(use('B'), 'b') }), B: level(s, { n: below(use('N'), 'n') }) },
      ['b', 'n'],
    ],
  };
  const name = 'inject' in controls ? undefined : 'go';
  it.each(Object.entries(recursions))('is reported in the written order one to six levels deep: %s', (__, [definitions, names]) => {
    for (const levels of [1, 2, 3, 4, 5, 6]) {
      const { schema, value, order } = openLevels(s, '/z', names, levels);
      const given = { go: 1, z: value, m: 1 };
      const written = [...order, '/m'];
      const failures = (z: Json) => listFailures(object({ go: NUMBER, z, m: s }, { $defs: definitions }), given, name);
      expect(failures(schema), levels + ' levels written out').toEqual(written);
      expect(failures(use('N')), levels + ' levels').toEqual(written);
    }
  });
  it('is reported in the written order one to six levels deep: the form itself', () => {
    const schema = level(s, { go: NUMBER, next: below({ $ref: '#' }, 'next') });
    for (const levels of [1, 2, 3, 4, 5, 6]) {
      const { value, order } = openLevels(s, '', ['next'], levels);
      expect(listFailures(schema, { go: 1, ...value }, name), levels + ' levels').toEqual(order);
    }
  });

  it('is reported where the setting comes from: a definition that the field takes and an open branch brings behind another', () => {
    const z = {
      type: 'object',
      allOf: [use('D')],
      anyOf: [use('E'), use('D')],
    };
    const definitions = {
      D: { properties: { s } },
      E: { properties: { t: s } },
    };
    const given = { go: 1, z: { s: 1, t: 1 } };
    const written = object({
      go: NUMBER,
      z: writeOut(z, definitions) as Json,
    });
    // The branch gives no setting beside the other declaration, but states its own conditions.
    const order =
      'active' in controls ? ['/z/t', '/z/s'] : ['/z/s', '/z/t'];
    expect(keepLast(listFailures(written, given, name))).toEqual(order);
    const shared = object({ go: NUMBER, z }, { $defs: definitions });
    expect(keepLast(listFailures(shared, given, name))).toEqual(order);
  });

  /** The value a definition below is opened with, and the addresses of its fields in the written order. */
  const shapes: Record<string, [z: Json, definitions: Json, value: unknown, order: string[]]> = {
    'an object': [use('D'), { D: object({ s, t: s }) }, { s: 1, t: 1 }, ['/z/s', '/z/t']],
    'a list': [list(use('D')), { D: object({ s, t: s }) }, [{ s: 1, t: 1 }, { s: 1, t: 1 }], ['/z/0/s', '/z/1/s', '/z/0/t', '/z/1/t']],
    'a list in an object': [
      use('O'),
      { D: object({ s }), O: object({ s, rows: list(use('D')), f: s }) },
      { s: 1, rows: [{ s: 1 }], f: 1 },
      ['/z/s', '/z/rows/0/s', '/z/f'],
    ],
    'a recursion': [
      use('N'),
      { N: level(s, { next: below(use('N'), 'next') }) },
      { more: true, s: 1, next: { more: true, s: 1, next: { more: false, s: 1, f: 1 }, f: 1 }, f: 1 },
      ['/z/s', '/z/next/s', '/z/next/next/s', '/z/next/next/f', '/z/next/f', '/z/f'],
    ],
    'a recursion through lists': [
      use('N'),
      { N: level(s, { rows: list(use('N')) }) },
      { s: 1, rows: [{ s: 1, rows: [{ s: 1, f: 1 }], f: 1 }], f: 1 },
      ['/z/s', '/z/rows/0/s', '/z/rows/0/rows/0/s', '/z/rows/0/rows/0/f', '/z/rows/0/f', '/z/f'],
    ],
    'a tuple': [
      { type: 'array', prefixItems: [use('D'), object({ t: s })] },
      { D: object({ s }) },
      [{ s: 1 }, { t: 1 }],
      ['/z/0/s', '/z/1/t'],
    ],
    'the rows behind a tuple': [
      { type: 'array', prefixItems: [object({ t: s })], items: use('D') },
      { D: object({ s }) },
      [{ t: 1 }, { s: 1 }, { s: 1 }],
      ['/z/0/t', '/z/1/s', '/z/2/s'],
    ],
    'a list with a setting beside the reference': [
      list({ ...use('D'), title: 'row' }),
      { D: object({ s, t: s }) },
      [{ s: 1, t: 1 }],
      ['/z/0/s', '/z/0/t'],
    ],
    'a list by a chain of references': [
      list(use('E')),
      { D: object({ s, t: s }), E: use('D') },
      [{ s: 1, t: 1 }],
      ['/z/0/s', '/z/0/t'],
    ],
    'a list whose rows state a condition of their own': [
      list({ allOf: [{ ...use('D'), controls: { active: './on === "yes"' } }], properties: { on: { type: 'string' }, t: s } }),
      { D: object({ s }) },
      [{ on: 'yes', s: 1, t: 1 }],
      ['/z/0/t', '/z/0/s'],
    ],
  };
  const places: Record<string, (order: string[]) => string[]> = {
    first: (order) => [...order, '/m'],
    last: (order) => ['/m', ...order],
    both: (order) => ['/m', ...order],
  };
  it.each(
    Object.entries(shapes).flatMap(([shape, rest]) =>
      Object.entries(places).map(([k, place]) => [shape, k, place, ...rest] as const),
    ),
  )('is reported at the place that applies: %s where two conditions bring it, %s', (__, k, place, z, definitions, value, order) => {
    const piece = (properties: Json, when?: string) => ({
      properties,
      ...(when && { controls: { active: '#/k === "' + when + '" || #/k === "both"' } }),
    });
    const schema = object(
      { go: NUMBER, k: { type: 'string' } },
      { allOf: [piece({ z }, 'first'), piece({ m: s }), piece({ z }, 'last')] },
    );
    const given = { go: 1, k, z: value, m: 1 };
    const written = listFailures(writeOut(schema, definitions, 4) as Json, given, name);
    expect(keepLast(written), 'written out').toEqual(place(order));
    expect(keepLast(listFailures({ ...schema, $defs: definitions }, given, name))).toEqual(place(order));
  });
});

describe('a failure in a piece whose rank a piece of the definition behind it has too', () => {
  const s: Json = { ...NUMBER, controls: THROWING['a formula'] };
  /** Something the row of `m` states. */
  const row = (properties: Json): Json => ({ properties: { m: list(object(properties)) } });

  it('is reported behind what stands before the piece while that of the definition is closed', () => {
    const schema = object(
      { go: NUMBER },
      {
        $defs: { D: { allOf: [{ controls: { active: false }, ...row({}) }] } },
        allOf: [use('D'), { ...use('D'), ...row({ y: s }), allOf: [row({ a: s })] }],
      },
    );
    expect(listFailures(schema, { go: 1, m: [{}] }, 'go')).toEqual(['/m/0/y', '/m/0/a']);
  });

  it('is reported by the way of its own reference while a later way brings the definition', () => {
    const when = (name: string, piece: Json): Json => ({ ...piece, controls: { active: `/${name} === 1` } });
    const E = { ...use('D'), allOf: [row({ e: s })] };
    const form = (one: number, two: number) => {
      const schema = object(
        { go: NUMBER, one: NUMBER, two: NUMBER },
        {
          $defs: { D: { type: 'object', allOf: [row({ d: s })] }, E },
          allOf: [when('one', use('E')), row({ b: s }), when('two', use('D'))],
        },
      );
      const value = { go: 0, one, two, m: [{}] };
      const mounted = mount(compileForm(schema as Parameters<typeof compileForm>[0]), value);
      const outcome = run(mounted, {
        kind: 'write',
        origin: 'call',
        mode: 'replace',
        target: { segments: ['go'] },
        value: 1,
      } satisfies OperationInput);
      if (outcome.kind !== 'settled') throw new Error(outcome.kind);
      return outcome.reports.flatMap((report) => ('host' in report ? [report.host.path] : []));
    };
    expect(form(1, 0)).toEqual(['/m/0/d', '/m/0/e', '/m/0/b']);
    expect(form(1, 1)).toEqual(['/m/0/e', '/m/0/b', '/m/0/d']);
    expect(form(0, 1)).toEqual(['/m/0/b', '/m/0/d']);
  });
});

describe('a type conflict of a definition that several ways bring', () => {
  const s: Json = { ...NUMBER, controls: THROWING['a formula'] };
  const when = (active: string, piece: Json): Json => ({ ...piece, controls: { active } });
  const m = { properties: { m: s } };
  const number = when('#/go === 1', { properties: { n: NUMBER } });
  const rows = { properties: { w: s, n: list(NUMBER) } };
  /** Load the form with every number 0, write `go`, and list what failed. */
  const listReports = (schema: Json, given: Json) => {
    const form = mount(compileForm(schema as Parameters<typeof compileForm>[0]), { go: 0, k: 0, ...given });
    const outcome = run(form, {
      kind: 'write',
      origin: 'call',
      mode: 'replace',
      target: { segments: ['go'] },
      value: 1,
    } satisfies OperationInput);
    if (outcome.kind !== 'settled') throw new Error(outcome.kind);
    return outcome.reports.flatMap((report) =>
      'host' in report ? [report.host.path] : report.kind === OPERATION_REPORT_TYPE_CONFLICT ? ['conflict'] : [],
    );
  };
  it.each<[string, Json[], Json, Json, string[]]>([
    ['the first of two', [use('B'), m, use('B')], { B: { ...rows, allOf: [number] } }, {}, ['conflict', '/m', '/w']],
    [
      'the second where the other type comes by that one alone',
      [use('B'), m, { allOf: [use('B'), number] }],
      { B: rows },
      {},
      ['/m', '/w', 'conflict'],
    ],
    [
      'the first one that is open',
      [when('#/k === 1', use('B')), m, use('B')],
      { B: { ...rows, allOf: [number] } },
      {},
      ['/m', '/w', 'conflict'],
    ],
    [
      'the first one in a row',
      [use('B'), m, use('B')].map((piece) => ({ properties: { rows: list(piece) } })),
      { B: { ...rows, allOf: [number] } },
      { rows: [{}] },
      ['conflict', '/rows/0/m', '/rows/0/w'],
    ],
  ])('is told by the way that brings it about: %s', (_, allOf, $defs, given, order) => {
    const form = object({ go: NUMBER, k: NUMBER }, { allOf });
    expect(keepLast(listReports(writeOut(form, $defs, 4) as Json, given)), 'written out').toEqual(order);
    expect(listReports({ ...form, $defs }, given)).toEqual(order);
  });
});
