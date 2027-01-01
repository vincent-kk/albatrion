import { it } from 'vitest';

import { type JointCase, playJointForm } from './fixtures/playJointForm';
import {
  active,
  box,
  hidden,
  list,
  number,
  object,
  piece,
  turning,
} from './fixtures/schemaPieces';

/** Every output is the answer of the Lean model. */
it.each<JointCase>([
  [
    'keeps it when an object takes the place of the object',
    { b: box },
    { on: 0, b: { h: 3, a: 1 } },
    { s: { '/b': { a: 2 } } },
    [
      [{ s: 1 }, { on: 0, b: { a: 2 } }],
      [{ on: 1 }, { on: 1, b: { h: 3, a: 2 } }],
    ],
  ],
  [
    'ends it in the rows of a list given anew, however equal',
    { l: list(box) },
    { on: 0, l: [{ h: 3, a: 1 }] },
    { s: { '/l': [{ a: 1 }] } },
    [
      [{ s: 1 }, { on: 0, l: [{ a: 1 }] }],
      [{ on: 1 }, { on: 1, l: [{ a: 1 }] }],
    ],
  ],
  [
    'ends it when the object was cleared before it is given',
    { b: box },
    { on: 0, b: { h: 3, a: 1 } },
    { t: { '/b': undefined }, s: { '/b': { a: 2 } } },
    [
      [{ t: 1, s: 1 }, { on: 0, b: { a: 2 } }],
      [{ on: 1 }, { on: 1, b: { a: 2 } }],
    ],
  ],
  [
    'ends it when an object around it left the name out before',
    { o: object({ b: box }) },
    { on: 0, o: { b: { h: 3, a: 1 } } },
    { t: { '/o': { z: 1 } }, s: { '/o': { b: { a: 2 } } } },
    [
      [{ t: 1, s: 1 }, { on: 0, o: { b: { a: 2 } } }],
      [{ on: 1 }, { on: 1, o: { b: { a: 2 } } }],
    ],
  ],
  [
    'ends it when it was cleared below the object that is given',
    { o: object({ b: box }) },
    { on: 0, o: { b: { h: 3, a: 1 } } },
    { t: { '/o/b': undefined }, s: { '/o': { b: { a: 2 } } } },
    [
      [{ t: 1, s: 1 }, { on: 0, o: { b: { a: 2 } } }],
      [{ on: 1 }, { on: 1, o: { b: { a: 2 } } }],
    ],
  ],
  [
    'ends it when the object is given inside one that left it out',
    { o: object({ b: box }) },
    { on: 0, o: { b: { h: 3, a: 1 } } },
    { t: { '/o': {} }, s: { '/o/b': { a: 2 } } },
    [
      [{ t: 1, s: 1 }, { on: 0, o: { b: { a: 2 } } }],
      [{ on: 1 }, { on: 1, o: { b: { a: 2 } } }],
    ],
  ],
  [
    'ends it when the object given after a clear is edited',
    { b: box },
    { on: 0, b: { h: 3, a: 1 } },
    { t: { '/b': undefined }, s: { '/b': { a: 2 }, '/b/a': 5 } },
    [
      [{ t: 1, s: 1 }, { on: 0, b: { a: 5 } }],
      [{ on: 1 }, { on: 1, b: { a: 5 } }],
    ],
  ],
  [
    'ends it when the object is given twice after a clear',
    { b: box },
    { on: 0, b: { h: 3, a: 1 } },
    { t: { '/b': undefined }, s: { '/b': { a: 2 }, './../b': { a: 3 } } },
    [
      [{ t: 1, s: 1 }, { on: 0, b: { a: 3 } }],
      [{ on: 1 }, { on: 1, b: { a: 3 } }],
    ],
  ],
  [
    'ends it when a write makes the object again inside a given one',
    { o: object({ b: box }) },
    { on: 0, o: { b: { h: 3, a: 1 } } },
    { t: { '/o': {} }, s: { '/o/b/a': 2 } },
    [
      [{ t: 1, s: 1 }, { on: 0, o: { b: { a: 2 } } }],
      [{ on: 1 }, { on: 1, o: { b: { a: 2 } } }],
    ],
  ],
  [
    'ends it in hidden rows that the list is given anew',
    { l: list(hidden) },
    { on: 0, l: [4] },
    { s: { '/l': [5] } },
    [
      [{ s: 1 }, { on: 0, l: [undefined] }],
      [{ on: 1 }, { on: 1, l: [5] }],
    ],
  ],
  [
    'ends it in rows that a piece had declared before',
    { l: { type: 'array' } },
    { on: 1, l: [4] },
    { s: { '/l': [5] } },
    [
      [{ on: 0 }, { on: 0, l: [undefined] }],
      [{ s: 1 }, { on: 0, l: [5] }],
      [{ on: 1 }, { on: 1, l: [undefined] }],
    ],
    piece('/on === 1', { l: { items: number } }),
  ],
  [
    'keeps it below an object that stays, whatever is written inside',
    { b: object({ a: number, c: object({ q: number }, active('/on === 1')) }) },
    { on: 0, b: { a: 1, c: { q: 3 } } },
    { s: { '/b/c/q': 5 } },
    [
      [{ s: 1 }, { on: 0, b: { a: 1 } }],
      [{ on: 1 }, { on: 1, b: { a: 1, c: { q: 3 } } }],
    ],
  ],
  [
    'lets a field that opens in the same step still take it',
    { b: box },
    { on: 0, b: { h: 3, a: 1 } },
    { s: { '/on': 1, '/b': undefined } },
    [[{ s: 1 }, { on: 1, b: { h: 3 } }]],
  ],
  [
    'ends it in the protected rows of a list, not in the protected object',
    { b: object({ h: hidden, l: list(object({ q: hidden })) }) },
    { on: 0 },
    { s: { '/b': {} } },
    [
      [{ s: 1, b: { h: 3, l: [{ q: 2 }] } }, { on: 0, b: { l: [{}] } }],
      [{ on: 1 }, { on: 1, b: { h: 3, l: [{}] } }],
    ],
  ],
  [
    'ends it in a list that it gives to the place of a number',
    {},
    { on: 1, c: [[3]] },
    { s: { '/c/0': [8] } },
    [
      [{ on: 0 }, { on: 0, c: [undefined] }],
      [{ s: 1 }, { on: 0, c: [undefined] }],
      [{ on: 1 }, { on: 1, c: [[undefined]] }],
    ],
    {
      allOf: [
        { ...active('/on !== 1'), properties: { c: list(number) } },
        { ...active('/on === 1'), properties: { c: list(list(number)) } },
      ],
    },
  ],
  [
    'ends it in a list that it gives to a place a number is about to have',
    { k: number, l: { type: 'array', ...active('/k !== 5') } },
    { on: 1, k: 0, l: [[3]] },
    { s: { '/l/0': [8] } },
    [
      [{ on: 0, k: 5 }, { on: 0, k: 5 }],
      [{ k: 0, s: 1 }, { on: 0, k: 0, l: [undefined] }],
      [{ on: 1 }, { on: 1, k: 0, l: [[undefined]] }],
    ],
    {
      allOf: [
        { ...active('/on !== 1'), properties: { l: { items: number } } },
        { ...active('/on === 1'), properties: { l: { items: list(number) } } },
      ],
    },
  ],
  [
    'keeps it below an object that another type shows',
    {},
    { on: 1, c: { q: 7 } },
    { s: { '/c': { q: 1, z: 3 } } },
    [
      [{ on: 0 }, { on: 0 }],
      [{ s: 1 }, { on: 0 }],
      [{ on: 1 }, { on: 1, c: { q: 7, z: 3 } }],
    ],
    turning,
  ],
  [
    'ends it when it clears the value that another type shows',
    {},
    { on: 1, c: { q: 7 } },
    { s: { '/c': undefined } },
    [
      [{ on: 0 }, { on: 0 }],
      [{ s: 1 }, { on: 0 }],
      [{ on: 1 }, { on: 1 }],
    ],
    turning,
  ],
  [
    'lets a field still take it whose address turns to an object in the same step',
    {},
    { on: 1, c: { q: 7 } },
    { s: { '/c': undefined, '/on': 1 } },
    [
      [{ on: 0 }, { on: 0 }],
      [{ s: 1 }, { on: 1, c: { q: 7 } }],
    ],
    turning,
  ],
])('what a hidden field keeps: a rule %s', playJointForm);

/** Every output is the answer of the Lean model. */
it.each<JointCase>([
  [
    'an object where there was none',
    { b: box },
    { on: 0 },
    { s: { '/b': { h: 5 } } },
    [
      [{ s: 1 }, { on: 0 }],
      [{ on: 1 }, { on: 1, b: { h: 5 } }],
    ],
  ],
  [
    'a value below an object that the write makes on its way',
    { b: object({ c: object({ q: number }, active('/on === 1')) }) },
    { on: 0 },
    { s: { '/b/c/q': 5 } },
    [
      [{ s: 1 }, { on: 0 }],
      [{ on: 1 }, { on: 1, b: { c: { q: 5 } } }],
    ],
  ],
  [
    'a row whose own answer opens the field',
    { l: list(object({ p: number, h: { ...number, ...active('../p === 1') } })) },
    { on: 0 },
    { s: { '/l': [{ p: 1, h: 5 }] } },
    [[{ s: 1 }, { on: 0, l: [{ p: 1, h: 5 }] }]],
  ],
  [
    'a row of a list that hides in the same step',
    { l: list(object({ q: number }), active('/on === 1')) },
    { on: 1, l: [] },
    { t: { '/l': [{ q: 4 }] }, s: { '/l/0': { q: 5, z: 6 }, '/on': 0 } },
    [
      [{ t: 1, s: 1 }, { on: 0 }],
      [{ on: 1 }, { on: 1, l: [{ q: 5, z: 6 }] }],
    ],
  ],
  [
    'rows without the key of a piece that did not apply then',
    {
      b: object({
        l: list(
          object({ m: object({ p: number }, piece('/on === 1', { r: number })) }),
          active('/on === 1'),
        ),
      }),
    },
    { on: 0 },
    { s: { '/b': { l: [{ m: { p: 0, r: 2, z: 1 } }] } } },
    [
      [{ s: 1 }, { on: 0 }],
      [{ on: 1 }, { on: 1, b: { l: [{ m: { p: 0, z: 1 } }] } }],
    ],
  ],
  [
    'a list whose rows no piece declared then',
    { k: number, b: object({ l: { type: 'array', ...active('/k === 1') } }) },
    { on: 0, k: 0 },
    { s: { '/b': { l: [4, 5] } } },
    [
      [{ s: 1 }, { on: 0, k: 0 }],
      [{ k: 1 }, { on: 0, k: 1, b: { l: [4, 5] } }],
      [{ on: 1 }, { on: 1, k: 1, b: { l: [undefined, undefined] } }],
    ],
    piece('/on === 1', { b: { properties: { l: { items: number } } } }),
  ],
  [
    'a list whose rows a piece declares in the same wave',
    { k: number, b: object({ l: { type: 'array', ...active('/k === 1') } }) },
    { on: 0, k: 0 },
    { s: { '/b': { l: [4, 5] }, '/on': 1 } },
    [
      [{ s: 1 }, { on: 1, k: 0 }],
      [{ k: 1 }, { on: 1, k: 1, b: { l: [undefined, undefined] } }],
    ],
    piece('/on === 1', { b: { properties: { l: { items: number } } } }),
  ],
  [
    'a list whose rows a piece declared then and ends in a later wave',
    { k: number, b: object({ l: { type: 'array', ...active('/k === 1') } }) },
    { on: 1, k: 0 },
    { s: { '/b': { l: [4, 5] }, '/t': 1 }, t: { '/on': 0 } },
    [
      [{ s: 1 }, { on: 0, k: 0 }],
      [{ k: 1 }, { on: 0, k: 1, b: { l: [undefined, undefined] } }],
      [{ on: 1 }, { on: 1, k: 1, b: { l: [4, 5] } }],
    ],
    piece('/on === 1', { b: { properties: { l: { items: number } } } }),
  ],
  [
    'nothing that outranks the default of a piece',
    {
      b: object(
        { p: number },
        piece('./p === 2', { u: { ...number, default: 7 } }),
      ),
    },
    { on: 0 },
    { s: { '/b': { p: 2, u: 1 } } },
    [[{ s: 1 }, { on: 0, b: { p: 2, u: 7 } }]],
  ],
  [
    'no name of a type that the address did not have then',
    {},
    { on: 0 },
    { s: { '/c': { q: 1, z: 3 }, '/on': 1 } },
    [[{ s: 1 }, { on: 1, c: { z: 3 } }]],
    turning,
  ],
  [
    'its name while the types of its object conflict',
    { c: object({ q: number }) },
    { on: 0 },
    { s: { '/c': { q: 1, z: 3 } } },
    [
      [{ on: 1 }, { on: 1 }],
      [{ s: 1 }, { on: 1 }],
      [{ on: 0 }, { on: 0, c: { q: 1, z: 3 } }],
    ],
    piece('/on === 1', { c: number }),
  ],
])('what a rule gives to a hidden field: %s', playJointForm);
