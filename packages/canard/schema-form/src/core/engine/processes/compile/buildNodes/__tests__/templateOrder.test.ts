import { expect, it, vi } from 'vitest';

import { blueprint } from '../../compile';

const NUMBER = { type: 'number' };

/** Refer to a definition. */
const refer = (name: string) => ({ $ref: '#/$defs/' + name });

/** Declare an object by its fields. */
const declare = (properties: object, others: object = {}) => ({
  type: 'object',
  properties,
  ...others,
});

/** The object `o` from `X` and `Y`: by the order of two fragments, and from a target and its place. */
const BY_FRAGMENTS = {
  type: 'object',
  allOf: [declare({ o: refer('X') }), declare({ o: refer('Y') })],
};
const BY_REFERENCE = { ...refer('T'), ...declare({ o: refer('X') }) };

/**
 * Count the templates of a form after every deferred layout was read.
 * @throws When a definition never meets its own template again.
 */
function countTemplates($defs: object, properties: object): number {
  const { nodes } = blueprint({ type: 'object', $defs, properties });
  for (let index = 0; index < nodes.length; index++) {
    if (index > 200) throw new Error('The templates do not end.');
    nodes[index].materializeChildren?.();
  }
  return nodes.length;
}

/** Two definitions of an object with one common field, and a target that holds the second. */
const defineTwo = (others: (name: string) => object = () => ({})) => ({
  X: declare({ x: NUMBER, s: NUMBER, ...others('X') }),
  Y: declare({ y: NUMBER, s: NUMBER, ...others('Y') }),
  T: declare({ o: refer('Y') }),
});

/** Templates that further fields add to a form with the first one. */
const countAdded = ($defs: object, first: object, ...further: object[]) =>
  countTemplates($defs, { first, ...further }) -
  countTemplates($defs, { first });

it('shares the templates of uses that come out the same, at any place and depth', () => {
  const $defs = defineTwo();
  expect(countAdded($defs, BY_FRAGMENTS, BY_FRAGMENTS)).toBe(1);
  expect(countAdded($defs, BY_REFERENCE, BY_REFERENCE)).toBe(1);
  expect(countAdded($defs, BY_REFERENCE, declare({ deep: BY_REFERENCE }))).toBe(
    2,
  );
});

it('gives a use a template of its own only where the inputs stand differently', () => {
  // The holder of `o`, `o` itself and `s`, the one field both definitions declare; `x` and `y` stay shared.
  expect(countAdded(defineTwo(), BY_FRAGMENTS, BY_REFERENCE)).toBe(3);
});

const NULLABLE = { type: ['object', 'null'] };

it.each([
  [
    'a list',
    (name: string) => ({ k: { type: 'array', items: refer(name) } }),
    {},
  ],
  ['a nullable object', (name: string) => ({ k: refer(name) }), NULLABLE],
  [
    'a ring',
    (name: string) => ({
      k: { type: 'array', items: refer(name === 'X' ? 'Y' : 'X') },
    }),
    {},
  ],
])(
  'ends for definitions that recur through %s at two orders',
  (_, others, type) => {
    const { X, Y, T } = defineTwo(others);
    const $defs = { X: { ...X, ...type }, Y: { ...Y, ...type }, T };
    expect(countAdded($defs, BY_REFERENCE, BY_REFERENCE)).toBe(1);
    expect(
      countTemplates($defs, { one: BY_FRAGMENTS, two: BY_REFERENCE }),
    ).toBeLessThan(40);
  },
);

/** The numbers from 0 below a count. */
const countTo = (count: number) =>
  Array.from({ length: count }, (_, index) => index);

/** A nullable object with a kind `v` and a conditional piece for each kind, whose field refers on. */
const chooseByKind = (pieces: number, build: (piece: number) => object) => ({
  type: ['object', 'null'],
  properties: { v: NUMBER },
  allOf: countTo(pieces).map((piece) => ({
    controls: { active: `./v === ${piece}` },
    properties: { ['r' + piece]: build(piece) },
  })),
});

/** Count the templates a form is built with before any value needs a deferred layout. */
const countBuilt = ($defs: object) =>
  blueprint({ type: 'object', $defs, properties: { p: refer('D') } }).nodes
    .length;

// Each definition is laid out once, with its kind and one field for each piece; the root and `p` come on top.
it.each([2, 4, 8, 16])(
  'builds one template for each use a definition states, with %i pieces',
  (pieces) => {
    const pass = (name: string) => chooseByKind(pieces, () => refer(name));
    expect(countBuilt({ D: pass('D') })).toBe(pieces + 3);
    expect(countBuilt({ D: pass('E'), E: pass('D') })).toBe(
      2 * (pieces + 1) + 2,
    );
    expect(countBuilt({ D: pass('E'), E: pass('F'), F: pass('D') })).toBe(
      3 * (pieces + 1) + 2,
    );
    // A list and its row for each piece.
    expect(
      countBuilt({
        D: chooseByKind(pieces, () => ({ type: 'array', items: refer('D') })),
      }),
    ).toBe(2 * pieces + 3);
    // Beside the reference each piece adds a field, so each combination is laid out: the pieces, its kind and its own field.
    const beside = chooseByKind(pieces, (piece) => ({
      ...refer('D'),
      properties: { ['a' + piece]: NUMBER },
    }));
    expect(countBuilt({ D: beside })).toBe(pieces * pieces + 3 * pieces + 3);
  },
);

it.each([2, 4, 8, 16])(
  'builds what leads back into a known cycle once, with %i pieces',
  (pieces) => {
    const passTo = (name: string) => chooseByKind(pieces, () => refer(name));
    const D = passTo('F');
    // The short way back through `E` is found first, and every piece of `F` and `G` leads to it.
    const $defs = {
      D: {
        ...D,
        allOf: [
          { controls: { active: './v === 99' }, properties: { e: refer('E') } },
          ...D.allOf,
        ],
      },
      E: {
        type: ['object', 'null'],
        properties: { v: NUMBER, back: refer('D') },
      },
      F: passTo('G'),
      G: { type: ['object', 'null'], properties: { v: NUMBER, e: refer('E') } },
    };
    // The root and `p`, the fields of `D`, `E`, `F` and `G`, each laid out once.
    expect(countBuilt($defs)).toBe(2 + (pieces + 2) + 2 + (pieces + 1) + 2);
  },
);

it('compiles the condition of every template that is laid out later', () => {
  const D = chooseByKind(3, (piece) => ({
    ...refer('D'),
    properties: { h: { ...NUMBER, controls: { active: `../v === ${piece}` } } },
  }));
  const { nodes, expressions } = blueprint({
    type: 'object',
    $defs: { D },
    properties: { p: refer('D') },
  });
  const compiled = new Set(expressions.map(({ schemaPath }) => schemaPath));
  const built = nodes.length;
  // One further level of every deferred template.
  for (let index = 0; index < built; index++)
    nodes[index].materializeChildren?.();
  expect(nodes.length).toBeGreaterThan(built);
  const conditions = nodes.flatMap(({ declarations }) =>
    declarations.flatMap(({ gates }) => gates),
  );
  expect(
    conditions
      .map(({ schemaPath }) => schemaPath)
      .filter((path) => !compiled.has(path)),
  ).toEqual([]);
});

it('still reports what only one of the recursive uses states wrongly', () => {
  const build = (wrong: object) => () =>
    countBuilt({
      D: chooseByKind(3, (piece) => ({
        ...refer('D'),
        ...(piece === 2 && wrong),
      })),
    });
  expect(build({})).not.toThrow();
  expect(
    build({
      controls: {
        fields: [{ targets: ['none'], controls: { visible: true } }],
      },
    }),
  ).toThrow('CHILDREN_TARGET_NOT_FOUND at #/$defs/D/allOf/2/properties/r2');
  expect(build({ properties: { w: { type: 'nonsense' } } })).toThrow(
    'UNKNOWN_JSON_SCHEMA at #/$defs/D/allOf/2/properties/r2/properties/w',
  );
});

it('reports a contradiction of a recursive definition used without a condition after one with a condition', () => {
  const D = {
    type: ['object', 'null'],
    properties: { v: NUMBER, next: refer('D') },
    oneOf: [{ properties: { v: { type: 'string' } } }],
  };
  const conditional = {
    controls: { active: '/on === 1' },
    properties: { first: refer('D') },
  };
  const open = (properties: object) => () =>
    blueprint({
      type: 'object',
      $defs: { D },
      properties: { on: NUMBER, ...properties },
      allOf: [conditional],
    });
  expect(open({})).not.toThrow();
  expect(open({ second: refer('D') })).toThrow();
});

it('ends for a list of the root itself', () => {
  const { nodes } = blueprint(
    declare({ s: NUMBER, k: { type: 'array', items: { $ref: '#' } } }),
  );
  for (let index = 0; index < nodes.length; index++)
    nodes[index].materializeChildren?.();
  // The root, its two fields and the row, whose fields are those two again.
  expect(nodes).toHaveLength(4);
});

/** Definitions that bring one another under one name, each with the next one and, under a condition, the one after it. */
const defineRing = (count: number) => {
  const at = (index: number) => refer('D' + (index % count));
  const definitions = countTo(count).map((index) => [
    'D' + index,
    declare({
      x: NUMBER,
      a: {
        ...at(index),
        allOf: [{ controls: { active: './x === 1' }, ...at(index + 1) }],
      },
      b: {
        ...at(index + 1),
        allOf: [{ controls: { active: '../x === 1' }, ...at(index + 2) }],
      },
    }),
  ]);
  return Object.fromEntries(definitions);
};

it('builds definitions that bring one another from two ways to each at most', () => {
  const { nodes } = blueprint({
    type: 'object',
    $defs: defineRing(8),
    properties: { r: refer('D0') },
  });
  // Each of the 8 definitions stands with its target and with the piece that holds it; every one of those can come twice for
  // each input of a slot. The ways themselves double with every level.
  expect(
    Math.max(...nodes.map(({ declarations }) => declarations.length)),
  ).toBeLessThan(200);
  expect(nodes.length).toBeLessThan(2000);
});

it('tells the error that is written first, also where a later one stands nearer to the root', () => {
  const mistake = (key: string) => ({ ...NUMBER, controls: { [key]: 1 } });
  const build = (properties: object) => () =>
    blueprint({
      type: 'object',
      $defs: { X: declare({ inner: declare({ deep: mistake('first') }) }) },
      properties,
    });
  const deep = refer('X');
  const near = mistake('second');
  expect(build({ deep, near })).toThrow('controls/first');
  expect(build({ near, deep })).toThrow('controls/second');
});

it('tells an error once, to the collector as well', () => {
  const collect = vi.fn();
  const wrong = { ...NUMBER, controls: { wrong: 1 } };
  expect(() =>
    blueprint(
      {
        type: 'object',
        properties: { a: declare({ b: wrong }), c: wrong },
      },
      { collect },
    ),
  ).toThrow('#/properties/a/properties/b/controls/wrong');
  expect(collect).toHaveBeenCalledOnce();
});

/** An object whose field `o` combines definitions in an order of their own. */
const combine = (...names: string[]) => ({
  type: 'object',
  allOf: names.map((name) => declare({ o: refer(name) })),
});

/** Which definition the recursive field of another one refers to, if there is one. */
const RECURSIONS: [string, (name: string) => object][] = [
  ['no definition', () => ({})],
  ['each definition itself', (name) => ({ next: refer(name) })],
  [
    'each definition the other one',
    (name) => ({ next: refer(name === 'X' ? 'Y' : 'X') }),
  ],
];

/** Two definitions, combined as `X`, `Y` far from the root and as `Y`, `X` near it. */
const cross = (
  inX: object,
  inY: object,
  recur: (name: string) => object,
  isFarFirst: boolean,
) => {
  const far = declare({ nested: combine('X', 'Y') });
  const near = combine('Y', 'X');
  return {
    type: 'object',
    $defs: {
      X: { ...NULLABLE, properties: { x: inX, ...recur('X') } },
      Y: { ...NULLABLE, properties: { y: inY, ...recur('Y') } },
    },
    properties: isFarFirst ? { far, near } : { near, far },
  };
};

it.each(RECURSIONS)(
  'tells the error of the combination that is written first, where %s recurs',
  (_, recur) => {
    const wrong = { ...NUMBER, controls: { wrong: 1 } };
    const tell = (inX: object, inY: object, isFarFirst: boolean) => () =>
      blueprint(cross(inX, inY, recur, isFarFirst));
    const IN_X = '#/$defs/X/properties/x';
    const IN_Y = '#/$defs/Y/properties/y';
    expect(tell(wrong, wrong, true)).toThrow(`${IN_X}/controls/wrong`);
    expect(tell(wrong, wrong, false)).toThrow(`${IN_Y}/controls/wrong`);
    // The near combination ends at `y`, before it reaches what the far one tells first.
    const inner = declare({ inner: wrong });
    expect(tell(inner, wrong, true)).toThrow(
      `${IN_X}/properties/inner/controls/wrong`,
    );
    expect(tell(inner, wrong, false)).toThrow(`${IN_Y}/controls/wrong`);
    expect(tell(wrong, inner, false)).toThrow(
      `${IN_Y}/properties/inner/controls/wrong`,
    );
  },
);

it.each(RECURSIONS)(
  'tells warnings in the order of the combination that is written first, where %s recurs',
  (_, recur) => {
    const tell = (isFarFirst: boolean) => {
      const collect = vi.fn();
      const ignored = { ...NUMBER, dependencies: {} };
      blueprint(cross(ignored, ignored, recur, isFarFirst), { collect });
      return collect.mock.calls.map(([{ schemaPath }]) => schemaPath);
    };
    const inOrder = ['#/$defs/X/properties/x', '#/$defs/Y/properties/y'];
    expect(tell(true)).toEqual(inOrder);
    expect(tell(false)).toEqual([...inOrder].reverse());
  },
);

it('lays a crossed combination out once more and not for every further use', () => {
  const $defs = defineTwo();
  const far = declare({ nested: combine('X', 'Y') });
  const near = combine('Y', 'X');
  const built = (properties: object) =>
    blueprint({ type: 'object', $defs, properties }).nodes.length;
  // The holder and `o` of the near combination, and the slot `s` both definitions declare; `x` and `y` are shared.
  expect(built({ far, near }) - built({ far })).toBe(3);
  // A further use adds the field that holds it.
  expect(built({ far, near, again: near }) - built({ far, near })).toBe(1);
});

it('ranks a definition where it is written first, although it recurs on the shortest way to what holds it', () => {
  const wrong = { ...NUMBER, controls: { wrong: 1 } };
  const when = (value: number, properties: object) => ({
    controls: { active: `/m === ${value}` },
    properties,
  });
  const $defs = {
    X: {
      ...NULLABLE,
      allOf: [when(1, { y: refer('Y') }), declare({ inX: wrong })],
    },
    Y: {
      ...NULLABLE,
      allOf: [when(2, { x: refer('X') }), declare({ inY: wrong })],
    },
  };
  const tell = (properties: object) => () =>
    blueprint({
      type: 'object',
      $defs,
      properties: { m: NUMBER, ...properties },
    });
  // The levels meet a conditional `Y` below the near `X`, where `X` recurs; below the far `Y` it does not.
  const far = declare({
    middle: { type: 'object', allOf: [when(3, { nested: refer('Y') })] },
  });
  const near = refer('X');
  expect(tell({ far, near })).toThrow('#/$defs/X/allOf/1/properties/inX');
  expect(tell({ near, far })).toThrow('#/$defs/Y/allOf/1/properties/inY');
});

it('tells a missing target where the definition is written first, although another place lays it out', () => {
  const wrong = declare(
    {},
    {
      controls: {
        fields: [{ targets: ['none'], controls: { visible: true } }],
      },
    },
  );
  const $defs = { X: declare({ inX: wrong }) };
  const tell = (properties: object) => () =>
    blueprint({ type: 'object', $defs, properties });
  // The far place holds `X` as a fragment, so it has a template of its own that borrows the children of the near one.
  const far = declare({
    middle: declare({
      nested: { type: 'object', allOf: [refer('X')] },
      inY: wrong,
    }),
  });
  const near = refer('X');
  expect(tell({ far, near })).toThrow('#/$defs/X/properties/inX');
  expect(tell({ near, far })).toThrow('#/$defs/X/properties/inX');
});
