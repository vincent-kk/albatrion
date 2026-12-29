import { it } from 'vitest';

import { type JointCase, playJointForm } from './fixtures/playJointForm';
import { active, list, number, object } from './fixtures/schemaPieces';

const text = { type: 'string' };
const shown = active('/on !== 1');
/** While `on` is 1 the container is hidden, and this piece gives a place in it another type. */
const meanwhile = (properties: object) => ({
  allOf: [{ ...active('/on === 1'), properties }],
});
const none = { s: {} };

/**
 * A place that shows no field shows no type, so what comes to it is divided by the names its declarations offer. Every output
 * is the answer of the Lean model.
 */
it.each<JointCase>([
  [
    'keeps the fields of the rows of a hidden list through a load',
    { c: { ...list(object({ p: text })), ...shown } },
    { on: 1, c: [{ p: 'x' }] },
    none,
    [[{ on: 0 }, { on: 0, c: [{ p: 'x' }] }]],
    meanwhile({ c: { type: 'array', items: text } }),
  ],
  [
    'keeps the rows in the rows of one',
    { c: { ...list(list(text)), ...shown } },
    { on: 1, c: [['x']] },
    none,
    [[{ on: 0 }, { on: 0, c: [['x']] }]],
    meanwhile({ c: { type: 'array', items: { type: 'object' } } }),
  ],
  [
    'keeps the fields of an object in a hidden object',
    { c: object({ p: object({ q: text }) }, shown) },
    { on: 1, c: { p: { q: 'x' } } },
    none,
    [[{ on: 0 }, { on: 0, c: { p: { q: 'x' } } }]],
    meanwhile({ c: object({ p: number }) }),
  ],
  [
    'keeps them in an input that brings the object and hides it',
    { c: object({ p: object({ q: text }) }, shown) },
    { on: 0 },
    none,
    [
      [{ on: 1, c: { p: { q: 'x' } } }, { on: 1 }],
      [{ on: 0 }, { on: 0, c: { p: { q: 'x' } } }],
    ],
    meanwhile({ c: object({ p: number }) }),
  ],
  [
    'keeps them in an input that writes over a list and hides it',
    { c: { ...list(object({ p: text })), ...shown } },
    { on: 0, c: [{ p: 'y' }] },
    none,
    [
      [{ on: 1, c: [{ p: 'x' }] }, { on: 1 }],
      [{ on: 0 }, { on: 0, c: [{ p: 'x' }] }],
    ],
    meanwhile({ c: { type: 'array', items: text } }),
  ],
  [
    'gives the names to no field where the other type showed',
    { c: { type: 'array' } },
    { on: 1, c: [{ p: 'x' }] },
    none,
    [[{ on: 0 }, { on: 0, c: [{}] }]],
    {
      allOf: [
        { ...active('/on === 1'), properties: { c: { items: text } } },
        { ...shown, properties: { c: { items: object({ p: text }) } } },
      ],
    },
  ],
])('%s', (...joint) => playJointForm(...joint));
