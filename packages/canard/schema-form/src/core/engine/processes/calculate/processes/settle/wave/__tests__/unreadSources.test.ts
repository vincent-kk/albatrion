import { it } from 'vitest';

import { type JointCase, playJointForm } from './fixtures/playJointForm';
import { active, list, number, object } from './fixtures/schemaPieces';

/** An object whose `q` is a number while `k` is 1 and a list while it is 2. */
const turning = object(
  { k: number },
  {
    allOf: [
      { ...active('./k === 1'), properties: { q: number } },
      { ...active('./k === 2'), properties: { q: list(number) } },
    ],
  },
);

/** The same object, with one more of its kind in `next` while `more` is 1. */
const recurring = {
  ...turning,
  properties: {
    k: number,
    more: number,
    next: { $ref: '#/$defs/T', ...active('../more === 1') },
  },
};

/**
 * `q` keeps a number while it is a list, which shows no value. A whole value from a handler ends the number, also when it is
 * the value the object shows. Every output is the answer of the Lean model.
 */
it.each<JointCase>([
  [
    'when the object is given what it shows',
    { c: turning },
    { c: { k: 2, q: 5 } },
    { s: { '/c': { k: 2 } } },
    [
      [{ s: 1 }, { c: { k: 2 } }],
      [{ c: { k: 1 } }, { c: { k: 1 } }],
    ],
  ],
  [
    'when the object is cleared in the load that protects the rest of it',
    { c: turning },
    { s: 1, c: { k: 2, q: 5 } },
    { s: { '/c': undefined } },
    [[{ c: { k: 1 } }, { c: { k: 1 } }]],
  ],
  [
    'in a row of a list that is given what it shows',
    { c: list(turning) },
    { c: [{ k: 2, q: 5 }] },
    { s: { '/c': [{ k: 2 }] }, t: { '/c/0/k': 1 } },
    [
      [{ s: 1 }, { c: [{ k: 2 }] }],
      [{ t: 1 }, { c: [{ k: 1 }] }],
    ],
  ],
  [
    'below a recursive property that has opened',
    { c: { $ref: '#/$defs/T' } },
    { c: { k: 0, more: 1, next: { k: 2, q: 5 } } },
    { s: { '/c': { k: 0, more: 1, next: { k: 2 } } } },
    [
      [{ s: 1 }, { c: { k: 0, more: 1, next: { k: 2 } } }],
      [{ c: { next: { k: 1 } } }, { c: { k: 0, more: 1, next: { k: 1 } } }],
    ],
    { $defs: { T: recurring } },
  ],
  [
    'but keeps it where the handler writes beside it',
    { c: turning },
    { c: { k: 2, q: 5 } },
    { s: { '/c/k': 2 } },
    [
      [{ s: 1 }, { c: { k: 2 } }],
      [{ c: { k: 1 } }, { c: { k: 1, q: 5 } }],
    ],
  ],
])('ends a source that no type reads %s', (...joint) =>
  playJointForm(...joint),
);
