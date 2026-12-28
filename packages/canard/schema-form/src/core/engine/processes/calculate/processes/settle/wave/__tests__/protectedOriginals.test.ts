import { it } from 'vitest';

import { type JointCase, playJointForm } from './fixtures/playJointForm';
import { active, box, list, number, object } from './fixtures/schemaPieces';

/** `c` appears with what it kept, which is protected, as `k` leaves 5. */
const leavesFive = active('/k !== 5');

/** Every output is the answer of the Lean model. */
it.each<JointCase>([
  [
    'a protected object that an object leaves out',
    { k: number, b: object({ c: { ...box, ...leavesFive }, a: number }) },
    { on: 0, k: 5, b: { c: { h: 3, a: 1 }, a: 1 } },
    { t: { '/b': { a: 2 } }, s: { '/t': 1 } },
    [
      [{ s: 1, k: 0 }, { on: 0, k: 0, b: { c: { a: 1 }, a: 2 } }],
      [{ on: 1 }, { on: 1, k: 0, b: { c: { h: 3, a: 1 }, a: 2 } }],
    ],
  ],
  [
    'the rows of a protected list that an object leaves out',
    { k: number, b: object({ c: { ...list(box), ...leavesFive }, a: number }) },
    { on: 0, k: 5, b: { c: [{ h: 3, a: 1 }], a: 1 } },
    { t: { '/b': { a: 2 } }, s: { '/t': 1 } },
    [
      [{ s: 1, k: 0 }, { on: 0, k: 0, b: { c: [{ a: 1 }], a: 2 } }],
      [{ on: 1 }, { on: 1, k: 0, b: { c: [{ h: 3, a: 1 }], a: 2 } }],
    ],
  ],
])('a rule keeps what a hidden field keeps in %s', playJointForm);

/** Every output is the answer of the Lean model. */
it.each<JointCase>([
  [
    'a protected object',
    {
      k: number,
      l: list(object({ d: object({ c: { ...box, ...leavesFive } }) })),
    },
    { on: 0, k: 5, l: [{ d: { c: { h: 3, a: 1 } }, a: 1 }] },
    { t: { '/l': [{ a: 2 }] }, s: { '/t': 1 } },
    [
      [{ s: 1, k: 0 }, { on: 0, k: 0, l: [{ d: { c: { a: 1 } }, a: 2 }] }],
      [{ on: 1 }, { on: 1, k: 0, l: [{ d: { c: { a: 1 } }, a: 2 }] }],
    ],
  ],
  [
    'the rows of a protected list',
    {
      k: number,
      l: list(object({ c: { ...list(box), ...leavesFive }, a: number })),
    },
    { on: 0, k: 5, l: [{ c: [{ h: 3, a: 1 }], a: 1 }] },
    { t: { '/l': [{ a: 2 }] }, s: { '/t': 1 } },
    [
      [{ s: 1, k: 0 }, { on: 0, k: 0, l: [{ c: [{ a: 1 }], a: 2 }] }],
      [{ on: 1 }, { on: 1, k: 0, l: [{ c: [{ a: 1 }], a: 2 }] }],
    ],
  ],
])(
  'a rule ends what a hidden field keeps in %s of a list it gives',
  playJointForm,
);
