import type { EqualityScene } from './runEqualityScene';

/** Number of virtual groups and of readers, as in the reviewer's scenes 7.8 and 7.9. */
const COUNT = 8;

/** A terminal object field, so the formula's whole value is one input. */
const OBJECT = { type: 'object', options: { terminal: true } } as const;
/** A number field. */
const NUMBER = { type: 'number' } as const;
/** A terminal array field. */
const ARRAY = { type: 'array', options: { terminal: true } } as const;

/**
 * A form whose `d` is a formula over `t` returning `make(t)`, read by a gate at `w`; `t` is
 * loaded 1 and written 2 (same value again, freshly made) and then 3 (the second value).
 * @param name - Scene name
 * @param schema - Schema of `d`
 * @param first - Value made for t = 1 and t = 2
 * @param second - Value made for t = 3
 * @returns The scene
 */
const createPairScene = (
  name: string,
  schema: typeof OBJECT | typeof ARRAY | typeof NUMBER,
  first: () => unknown,
  second: () => unknown,
): EqualityScene => ({
  name,
  schema: {
    type: 'object',
    properties: {
      t: { type: 'number' },
      d: { ...schema, controls: { derived: '@.make(../t)' } },
      w: { type: 'string', controls: { active: '@.gate(../d) !== false' } },
    },
  },
  value: { t: 1 },
  make: (t) => (t < 3 ? first() : second()),
  observed: ['', '/d'],
  writes: [
    ['/t', 2],
    ['/t', 3],
  ],
});

/**
 * Design 4 scene e's pinned forms and the reviewer's additions (section 6, items e, 5 and 6).
 * @returns The scenes in a fixed order
 */
export function createEqualityScenes(): EqualityScene[] {
  const groups = Object.fromEntries(
    Array.from({ length: COUNT }, (_, index) => [
      `g${index}`,
      { fields: ['a', 'b'] },
    ]),
  );
  const readers = Object.fromEntries(
    Array.from({ length: COUNT }, (_, index) => [
      `r${index}`,
      { type: 'number', controls: { derived: '../d/k + 1' } },
    ]),
  );
  return [
    {
      name: '7.8 eight virtual groups after an unrelated write',
      schema: {
        type: 'object',
        properties: {
          other: { type: 'string' },
          a: { type: 'string' },
          b: { type: 'string' },
          w: {
            type: 'string',
            controls: { active: '@.gate(../g0) !== false' },
          },
        },
        options: { virtual: groups },
      },
      value: { other: 'x', a: '1', b: '2' },
      observed: ['', '/g0', '/g7'],
      writes: [['/other', 'y']],
    },
    {
      name: '7.9 derived object rebuilt with the same content',
      schema: {
        type: 'object',
        properties: {
          t: { type: 'number' },
          d: {
            ...OBJECT,
            controls: { derived: '../t > 0 ? ({ k: 1 }) : ({ k: 0 })' },
          },
          w: { type: 'string', controls: { active: '@.gate(../d) !== false' } },
          ...readers,
        },
      },
      value: { t: 1 },
      observed: ['', '/d', '/r0'],
      writes: [['/t', 2]],
    },
    createPairScene(
      'derived {a,b} then {b,a}',
      OBJECT,
      () => ({ a: 1, b: 2 }),
      () => ({ b: 2, a: 1 }),
    ),
    createPairScene(
      'derived null-prototype object then a plain one',
      OBJECT,
      () => Object.assign(Object.create(null), { a: 1 }),
      () => ({ a: 1 }),
    ),
    createPairScene(
      'derived -0 then +0',
      NUMBER,
      () => -0,
      () => 0,
    ),
    createPairScene(
      'derived NaN then NaN',
      NUMBER,
      () => NaN,
      () => NaN,
    ),
    createPairScene(
      'derived sparse array then undefined entry',
      ARRAY,
      // eslint-disable-next-line no-sparse-arrays
      () => [, 1],
      () => [undefined, 1],
    ),
    createPairScene(
      'derived {a:undefined} then {}',
      OBJECT,
      () => ({ a: undefined }),
      () => ({}),
    ),
    createPairScene(
      'derived Date(1000) then Date(1000)',
      OBJECT,
      () => new Date(1000),
      () => new Date(1000),
    ),
    createPairScene(
      'derived 1,000 objects rebuilt with the same content',
      ARRAY,
      () => Array.from({ length: 1000 }, (_, i) => ({ i })),
      () => Array.from({ length: 1000 }, (_, i) => ({ i })),
    ),
  ];
}
