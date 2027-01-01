import { expect, it } from 'vitest';

import type { AuthoredSchema } from '../../../../../../foundations/types/jsonSchema';
import { type Input, replayInputs } from './fixtures/replayInputs';

const number = { type: 'number' } as const;
const gated = (active: string) => ({ ...number, controls: { active } });
const object = (properties: object, rest: object = {}) =>
  ({ type: 'object', properties, ...rest }) as AuthoredSchema;
const fragment = (active: string, properties: object) => ({
  controls: { active },
  properties,
});
/** `f` shows while `g` is 1. */
const record = object({ c: number, f: gated('/g === 1') });
const holding = (p: object, allOf: object[] = []) =>
  object({ g: number, h: number, p }, { allOf });
/** `s` is a number while `on` is 1, an object while it is 3. */
const switching = object(
  { on: number },
  {
    allOf: [
      fragment('/on === 1', { s: number }),
      fragment('/on === 3', { s: object({ x: number }) }),
    ],
  },
);
const open: Input = { set: ['/g', 1] };
const nested = (value: unknown) => ({ p: { s: { t: value } } });

/** The outputs after the load are answers of the model. */
it.each<[string, AuthoredSchema, unknown, Input[], unknown[]]>([
  [
    'keeps the value of a hidden field where there was no value',
    holding(record),
    {},
    [{ merge: { p: { c: 1, f: 5, e: 2 } } }, open],
    [{ p: { c: 1, e: 2 } }, { g: 1, p: { c: 1, f: 5, e: 2 } }],
  ],
  [
    'keeps it where null was',
    holding({ ...record, type: ['object', 'null'] }),
    { p: null },
    [{ merge: { p: { c: 1, f: 5 } } }, open],
    [{ p: { c: 1 } }, { g: 1, p: { c: 1, f: 5 } }],
  ],
  [
    'keeps it where a value was that the object cannot read',
    holding(record),
    { p: 7 },
    [{ merge: { p: { c: 2, f: 5 } } }, open],
    [{ p: { c: 2 } }, { g: 1, p: { c: 2, f: 5 } }],
  ],
  [
    'keeps it after the object was cleared, instead of the former original',
    holding(record),
    { p: { c: 1, f: 9 } },
    [{ overwrite: {} }, { overwrite: { p: { c: 2, f: 5 } } }, open],
    [{}, { p: { c: 2 } }, { g: 1, p: { c: 2, f: 5 } }],
  ],
  [
    'keeps it in every object that arrives with its parents',
    holding(object({ s: object({ t: record }) })),
    {},
    [{ merge: nested({ c: 1, f: 5 }) }, open],
    [nested({ c: 1 }), { g: 1, ...nested({ c: 1, f: 5 }) }],
  ],
  [
    'leaves it a key of an object that was there',
    holding(record),
    { p: { c: 1, f: 99 } },
    [{ merge: { p: { f: 5 } } }, open],
    [{ p: { c: 1, f: 5 } }, { g: 1, p: { c: 1, f: 99 } }],
  ],
  [
    'shows the written value to the conditions of the same input',
    holding(object({ c: number, f: gated('/p/f === 5') })),
    {},
    [{ merge: { p: { c: 1, f: 5 } } }],
    [{ p: { c: 1, f: 5 } }],
  ],
  [
    'gives it to a field of a fragment the input applies',
    holding(object({ c: number }), [
      fragment('/g === 1', { p: object({ f: gated('/h === 1') }) }),
    ]),
    {},
    [{ merge: { g: 1, p: { c: 1, f: 5 } } }, { set: ['/h', 1] }],
    [
      { g: 1, p: { c: 1 } },
      { g: 1, h: 1, p: { c: 1, f: 5 } },
    ],
  ],
  [
    'leaves it a key when the input ends the fragment that offered the name',
    holding(object({ c: number }), [
      fragment('/g !== 1', { p: object({ f: gated('/h === 1') }) }),
    ]),
    {},
    [
      { merge: { g: 1, p: { c: 1, f: 5 } } },
      { set: ['/g', 0] },
      { set: ['/h', 1] },
    ],
    [
      { g: 1, p: { c: 1, f: 5 } },
      { g: 0, p: { c: 1, f: 5 } },
      { g: 0, h: 1, p: { c: 1 } },
    ],
  ],
  [
    'leaves the value of a live field that hides with the input to the field',
    holding(object({ c: number }), [
      fragment('/g !== 1', { p: object({ v: number }) }),
    ]),
    {},
    [{ merge: { g: 1, p: { c: 1, v: 4 } } }, { set: ['/g', 0] }],
    [
      { g: 1, p: { c: 1 } },
      { g: 0, p: { c: 1, v: 4 } },
    ],
  ],
  [
    'keeps it in an object that leaves with the input',
    holding(
      object(
        { c: number },
        {
          controls: { active: '/g !== 1' },
          allOf: [fragment('/z !== 1', { f: gated('/h === 1') })],
        },
      ),
    ),
    {},
    [
      { merge: { g: 1, p: { c: 1, f: 5 } } },
      { set: ['/g', 0] },
      { set: ['/h', 1] },
    ],
    [{ g: 1 }, { g: 0, p: { c: 1 } }, { g: 0, h: 1, p: { c: 1, f: 5 } }],
  ],
  [
    'keeps it in an object that appears with the input',
    holding(
      object(
        { c: number, f: gated('/g === 2') },
        { controls: { active: '/g !== 1' } },
      ),
    ),
    { g: 1 },
    [{ merge: { g: 0, p: { c: 1, f: 5 } } }, { set: ['/g', 2] }],
    [
      { g: 0, p: { c: 1 } },
      { g: 2, p: { c: 1, f: 5 } },
    ],
  ],
  [
    'leaves it a key of an object that appears with the original it kept',
    holding(
      object(
        { c: number, f: gated('/g === 2') },
        { controls: { active: '/g !== 1' } },
      ),
    ),
    { g: 1, p: { c: 0, f: 9 } },
    [{ merge: { g: 0, p: { c: 1, f: 5 } } }, { set: ['/g', 2] }],
    [
      { g: 0, p: { c: 1, f: 5 } },
      { g: 2, p: { c: 1, f: 9 } },
    ],
  ],
  [
    'leaves an object it brings hidden the names that no fragment offers yet',
    holding(
      object({
        s: object({ k: number }, { controls: { active: '/g === 1' } }),
      }),
      [fragment('/h === 1', { p: object({ s: object({ v: number }) }) })],
    ),
    {},
    [{ merge: { p: { s: { k: 1, v: 5 } } } }, { set: ['/h', 1] }, open],
    [{}, { h: 1 }, { g: 1, h: 1, p: { s: { k: 1 } } }],
  ],
  [
    'gives no field a value where only a number is declared',
    switching,
    { on: 1 },
    [{ overwrite: { on: 1, s: { x: 2, y: 6 } } }, { set: ['/on', 3] }],
    [{ on: 1 }, { on: 3, s: { y: 6 } }],
  ],
])('an arriving object %s', (_title, schema, initial, inputs, outputs) => {
  expect(replayInputs(schema, initial, inputs).outputs.slice(1)).toEqual(
    outputs,
  );
});

/** The form itself is such a place while it has no value. */
it.each<[string, object, unknown, Input[], unknown[]]>([
  [
    'has no value and is overwritten',
    {},
    undefined,
    [{ overwrite: { g: 0, f: 5 } }, open],
    [{ g: 0 }, { g: 1, f: 5 }],
  ],
  [
    'has no value and takes a merge',
    {},
    undefined,
    [{ merge: { g: 0, f: 5 } }, open],
    [{ g: 0 }, { g: 1, f: 5 }],
  ],
  [
    'opened as an empty object',
    {},
    {},
    [{ merge: { g: 0, f: 5 } }, open],
    [{ g: 0, f: 5 }, { g: 1 }],
  ],
  [
    'opened with a default below it',
    { d: { ...number, default: 3 } },
    undefined,
    [{ merge: { g: 0, f: 5 } }, open],
    [
      { g: 0, d: 3, f: 5 },
      { g: 1, d: 3 },
    ],
  ],
  [
    'got its value from an earlier write of a child',
    {},
    undefined,
    [{ set: ['/g', 0] }, { merge: { f: 5 } }, open],
    [{ g: 0 }, { g: 0, f: 5 }, { g: 1 }],
  ],
])(
  'divides what a form gets that %s',
  (_title, more, initial, inputs, outputs) => {
    const schema = object({ g: number, f: gated('/g === 1'), ...more });
    expect(replayInputs(schema, initial, inputs).outputs.slice(1)).toEqual(
      outputs,
    );
  },
);

it('leaves the name of a fragment that does not apply a key of a form without a value', () => {
  const schema = object(
    { g: number },
    { allOf: [fragment('/g === 1', { v: number })] },
  );
  const { outputs } = replayInputs(schema, undefined, [
    { merge: { g: 0, v: 5 } },
    open,
  ]);
  expect(outputs.slice(1)).toEqual([{ g: 0, v: 5 }, { g: 1 }]);
});

/** `z` shows while `k` has an `e`, and its handler notes in `seen` that it did. */
const watched = (type: object) =>
  object({
    seen: number,
    k: { properties: { e: object({ f: number }) }, ...type },
    z: {
      ...number,
      default: 5,
      controls: {
        active: '/k/e !== undefined',
        inject: (value: unknown) => (value === 5 ? { '/seen': 1 } : undefined),
      },
    },
  });

it.each<[string, object, unknown, unknown]>([
  ['null', { type: ['object', 'null'] }, null, null],
  ['a number', {}, 3, 'seven'],
  ['a list', {}, [1], {}],
])(
  'shows no condition what a field cannot read as a key of an object that arrives where %s was',
  (_, type, former, f) => {
    const { outputs } = replayInputs(watched(type), { k: former }, [
      { merge: { k: { e: { f } } } },
    ]);
    expect(outputs.at(-1)).toEqual({});
  },
);
