import { describe, expect, it } from 'vitest';

import type { ArrayNode } from '../../surface';
import { listShown, openForm } from './fixtures/listShown';
import { writeOut } from './fixtures/writeOut';

describe('what a field shows of a definition that several ways bring', () => {
  it.each([
    { setting: { default: 3 }, target: { default: 2 }, key: 'default' },
    { setting: { title: 'use' }, target: { title: 'target' }, key: 'title' },
  ])('is the $key beside the reference until a later way opens', ({ setting, target, key }) => {
    const item = (more: object) => ({
      m: { type: 'array', items: { type: 'number', ...more } },
    });
    const nullable = { type: ['object', 'null'] };
    const root = openForm(
      {
        type: 'object',
        properties: {
          a: { type: 'number' },
          p: {
            $ref: '#/$defs/D',
            properties: item(setting),
            allOf: [{ controls: { active: '../a === 1' }, $ref: '#/$defs/D' }],
          },
        },
        $defs: { D: { ...nullable, properties: item(target) } },
      },
      { a: 0, p: { m: [7] } },
    );
    const read = () => (root.find('/p/m/0')!.jsonSchema as Record<string, unknown>)[key];
    const shown = [read()];
    for (const a of [1, 0]) {
      root.find('/a')!.setValue(a as never);
      shown.push(read());
    }
    const [own] = Object.values(setting);
    const [other] = Object.values(target);
    expect(shown).toEqual([own, other, own]);
  });

  it('is every field that is there, beside a reference and of it, one reference or several', () => {
    const D = { type: 'object', properties: { x: { type: 'number' } } };
    const use = { $ref: '#/$defs/D', properties: { q: { type: 'number' } } };
    const show = (p: object, value: object) =>
      listShown(openForm({ type: 'object', properties: { p }, $defs: { D } }, { p: value }));
    expect(show(use, {})[0]).toBe('/p [["properties",["x","q"]]]');
    expect(show({ type: 'array', items: use }, [{}] as never)[1]).toBe('/p/0 [["properties",["x","q"]]]');
    expect(show({ allOf: [{ $ref: '#/$defs/D' }, use] }, {})[0]).toBe('/p [["properties",["x","q"]]]');
  });

  it('is the type of its rows as a name, where another way has rows of another type', () => {
    const G = { $ref: '#/$defs/G' };
    const root = openForm(
      {
        type: 'object',
        $defs: { G: {} },
        properties: { c: { type: 'number' } },
        allOf: [
          { controls: { active: '/c === 1' }, properties: { p: { items: { ...G, type: 'string' } } } },
          { properties: { p: { items: { ...G, properties: {} } } } },
        ],
      },
      {},
    );
    expect(root.find('/p')!.jsonSchema).toMatchObject({ items: { type: 'object' } });
  });

  it('is one narrowed type as a list, whichever way of a definition is open', () => {
    const G = { allOf: [{ type: 'number', properties: { x: { type: 'number' } }, controls: { active: '/c === 1' } }] };
    const when = (active: string) => ({ $ref: '#/$defs/G', controls: { active } });
    const field = (p: object) => ({ properties: { p } });
    const number = { type: 'number' };
    const schema = {
      type: 'object',
      properties: { a: number, b: number, c: number },
      allOf: [field({ oneOf: [{ anyOf: [when('/a === 1')] }] }), field({ oneOf: [when('/b === 1')] })],
      $defs: { G },
    };
    for (const form of [schema, writeOut(schema)]) {
      const root = openForm(form, { a: 1, b: 0, c: 1, p: { x: 2 } });
      root.find('/c')!.setValue(0 as never);
      root.find('/c')!.setValue(1 as never);
      const p = root.find('/p')!;
      expect([p.type, p.jsonSchema]).toMatchObject(['object', { type: ['number'] }]);
    }
  });

  it('opens a list whose rows set something directly beside a reference that a later way brings alone', () => {
    const [D, F] = ['D', 'F'].map((name) => ({ $ref: `#/$defs/${name}` }));
    const list = (items: object) => ({ properties: { p: { type: 'array', items } } });
    const root = openForm(
      {
        type: 'object',
        properties: {
          a: { type: 'number' },
          ...list({ ...D, properties: { f: { ...F, type: 'array', title: 'use' } } }).properties,
        },
        allOf: [{ controls: { active: '/a === 1' }, ...list(D) }],
        $defs: {
          D: { type: 'object', properties: { f: F } },
          F: { type: 'array', title: 'target', items: { type: 'number' } },
        },
      },
      { a: 0, p: [{ f: [] }] },
    );
    const shown = [0, 1, 0].map((a) => {
      root.find('/a')!.setValue(a as never);
      return (root.find('/p/0/f')!.jsonSchema as Record<string, unknown>).title;
    });
    expect(shown).toEqual(['use', 'target', 'use']);
  });

  it.each<[string, string, unknown, unknown]>([
    ['additionalItems', 'array', true, false],
    ['oneOf', 'object', [{ title: 'use' }], [{ title: 'target' }]],
    ['anyOf', 'object', [{ title: 'use' }], [{ title: 'target' }]],
    ['then', 'object', { title: 'use' }, { title: 'target' }],
  ])(
    'is the `%s` of a piece beside the reference until a later way opens, and that of the target where both state it at one place',
    (key, type, use, target) => {
      const field = (value: unknown) => ({
        properties: { f: { type, ...(key === 'then' && { if: {} }), [key]: value } },
      });
      const list = (items: object) => ({ properties: { p: { type: 'array', items } } });
      const D = { $ref: '#/$defs/D' };
      const show = (put: (each: object) => object, own = put(field(use)), given = put(field(target))) => {
        const root = openForm(
          {
            type: 'object',
            properties: { a: { type: 'number' }, ...list({ ...D, ...own }).properties },
            allOf: [{ controls: { active: '/a === 1' }, ...list(D) }],
            $defs: { D: { type: 'object', ...given }, F: field(target).properties.f },
          },
          { a: 0, p: [{ f: type === 'array' ? [] : {} }] },
        );
        return [0, 1, 0].map((a) => {
          root.find('/a')!.setValue(a as never);
          return (root.find('/p/0/f')!.jsonSchema as Record<string, unknown>)[key];
        });
      };
      const inPiece = (each: object) => ({ allOf: [each] });
      expect(show(inPiece)).toEqual([use, target, use]);
      expect(show((each) => each)).toEqual([target, target, target]);
      const F = { $ref: '#/$defs/F' };
      const beside = { properties: { f: { ...F, ...field(use).properties.f } } };
      expect(show(inPiece, beside, { properties: { f: F } })).toEqual([target, target, target]);
    },
  );

  it.each([
    ['items', (row: object) => row, (shown: unknown) => shown],
    ['prefixItems', (row: object) => [row], (shown: unknown) => (shown as unknown[])[0]],
  ])('is in the `%s` of a list what its next row shows, whichever way gives the row its settings', (key, write, read) => {
    const field = (title: string) => ({
      properties: { f: { type: 'array', [key]: write({ type: 'number', title }) } },
    });
    const list = (items: object) => ({ properties: { p: { type: 'array', items } } });
    const D = { $ref: '#/$defs/D' };
    const show = (own: object, given: object) => {
      const root = openForm(
        {
          type: 'object',
          properties: { a: { type: 'number' }, ...list({ ...D, ...own }).properties },
          allOf: [{ controls: { active: '/a === 1' }, ...list(D) }],
          $defs: { D: { type: 'object', ...given } },
        },
        { a: 0, p: [{ f: [] }] },
      );
      return [0, 1, 0].map((a) => {
        root.find('/a')!.setValue(a as never);
        const rows = root.find('/p/0/f') as ArrayNode;
        const shown = read((rows.jsonSchema as Record<string, unknown>)[key]);
        rows.push();
        expect(shown).toEqual(root.find('/p/0/f/0')!.jsonSchema);
        rows.clear();
        return (shown as { title: string }).title;
      });
    };
    const inPiece = (each: object) => ({ allOf: [each] });
    expect(show(inPiece(field('use')), inPiece(field('target')))).toEqual(['use', 'target', 'use']);
    expect(show(field('use'), field('target'))).toEqual(['use', 'target', 'use']);
  });

  it('is the `$ref` to the definition whose settings a row shows, where another piece brings that one again', () => {
    const rows = (name: string) => ({ properties: { next: { type: 'array', items: { $ref: `#/$defs/${name}` } } } });
    const nullable = (title: string, more: object) => ({ type: ['object', 'null'], title, ...more });
    const root = openForm(
      {
        type: 'object',
        properties: { a: { type: 'number' }, p: { $ref: '#/$defs/A', title: 'use' } },
        $defs: {
          A: nullable('A', { ...rows('A'), allOf: [rows('B'), { controls: { active: '/a === 1' }, ...rows('B') }] }),
          B: nullable('B', { properties: { h: { type: 'number' } } }),
        },
      },
      { a: 0, p: { next: [{}] } },
    );
    expect(root.find('/p/next/0')!.jsonSchema).toMatchObject({ $ref: '#/$defs/B', title: 'B' });
  });

  it.each<[string, object, string]>([
    ['oneOf', { oneOf: [{}] }, 'E'],
    ['anyOf', { anyOf: [{}] }, 'E'],
    ['oneOf with a tag', { controls: { discriminator: 'kind' }, oneOf: [{ kind: { const: 1 } }] }, 'D'],
  ])('is the `$ref` to the definition that gives a row its settings, where %s brings another one', (_, holder, expected) => {
    const bring = (name: string, more = {}) => ({ properties: { p: { $ref: `#/$defs/${name}` }, ...more } });
    const define = (title: string) => ({
      type: 'object',
      title,
      properties: { g: { type: 'number' }, n: { type: 'array', items: { $ref: `#/$defs/${title}` } } },
    });
    const branches = Object.fromEntries(
      Object.entries(holder).map(([key, value]) => [
        key,
        Array.isArray(value) ? value.map((tag) => bring('D', tag)) : value,
      ]),
    );
    const root = openForm(
      {
        type: 'object',
        properties: { b: { type: 'number' }, kind: { type: 'number' } },
        ...branches,
        allOf: [bring('D'), bring('E'), { controls: { active: '/b === 1' }, ...bring('D') }],
        $defs: { D: define('D'), E: define('E') },
      },
      { b: 0, kind: 1, p: { n: [{ n: [{}] }] } },
    );
    for (const address of ['/p/n/0', '/p/n/0/n/0'])
      expect(root.find(address)!.jsonSchema).toMatchObject({ $ref: `#/$defs/${expected}`, title: expected });
  });

  const refer = (name: string, more = {}) => ({ $ref: `#/$defs/${name}`, ...more });
  const define = (title: string) => ({ type: 'number', title });
  /** Open `p` and read what the field at `path` shows, and what a list says of its next row. */
  const showReference = (p: object, $defs: object, value: unknown, path: string) => {
    const root = openForm({ type: 'object', properties: { p }, $defs } as never, { p: value });
    const read = (schema: unknown) => {
      const { title, $ref } = schema as Record<string, unknown>;
      return [title, $ref];
    };
    const shown = [read(root.find(path)!.jsonSchema)];
    const { items } = root.find('/p')!.jsonSchema as { items?: object };
    if (items) shown.push(read(items));
    return shown;
  };
  const list = (items: object) => ({ type: 'array', items });

  it.each<[string, (use: object, target: object) => [p: object, $defs: object, value: unknown, path: string]]>([
    ['rows', (use, target) => [refer('L', { items: use }), { L: list(target) }, [5], '/p/0']],
    ['a field', (use, target) => [refer('O', { properties: { x: use } }), { O: { type: 'object', properties: { x: target } } }, { x: 5 }, '/p/x']],
    ['a tuple place', (use, target) => [refer('L', { prefixItems: [use] }), { L: { type: 'array', prefixItems: [target] } }, [5], '/p/0']],
    ['rows of a list that two references bring', (use, target) => [refer('M', { items: use }), { M: refer('L'), L: list(target) }, [5], '/p/0']],
    ['rows of a piece', (use, target) => [{ ...list(target), allOf: [{ items: use }] }, {}, [5], '/p/0']],
  ])('is the `$ref` whose definition gives the settings, where %s beside a `$ref` name another one than its target', (_, place) => {
    for (const [use, target] of [['A', 'B'], ['B', 'A']])
      for (const more of [{}, { description: 'beside' }]) {
        const [p, $defs, value, path] = place(refer(use, more), refer(target));
        for (const shown of showReference(p, { A: define('A'), B: define('B'), ...$defs }, value, path))
          expect(shown).toEqual([use, `#/$defs/${use}`]);
      }
  });

  it.each([
    ['says nothing itself', refer('E'), 'E', 'E'],
    ['has a title', refer('E', { title: 'D' }), 'D', 'E'],
    ['leads there by a third one', refer('F', { title: 'D' }), 'D', 'E'],
  ])('is the `$ref` to the last definition where one refers to another and %s', (_, D, title, last) => {
    const $defs = { D, E: define('E'), F: refer('E'), B: define('B') };
    const expected = `#/$defs/${last}`;
    expect(showReference(refer('D'), $defs, 5, '/p')).toEqual([[title, expected]]);
    for (const [use, shownTitle] of [[refer('D'), title], [refer('D', { title: 'use' }), 'use']] as const)
      for (const p of [list(use), refer('L', { items: use })])
        for (const shown of showReference(p, { ...$defs, L: list(refer('B')) }, [5], '/p/0'))
          expect(shown).toEqual([shownTitle, expected]);
  });
});
