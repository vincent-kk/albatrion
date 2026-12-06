import type { AuthoredSchema } from '../../../../types/jsonSchema';
import type { ReplayScene } from './types';

/** A box that is terminal while its switch is on, and opens (becomes a branch) when the switch is written off. */
const box = (p: number): AuthoredSchema => ({
  type: 'object', properties: { p: { type: 'number', default: p }, q: { type: 'string' } },
});
const closes = (name: string) => ({
  controls: { active: `./closed${name} === true` }, properties: { [`box${name}`]: { options: { terminal: true } } },
});
const tail = Object.fromEntries(Array.from({ length: 6 }, (_, index) => [`t${index}`, { type: 'number' }]));
const list: AuthoredSchema = { type: 'array', items: { type: 'object', properties: { a: { type: 'number' } } } };
const items = Array.from({ length: 6 }, (_, a) => ({ a }));

/**
 * Borrowing after a load start (design-s7-u4-opening-coverage): an opening, a load or a load start inside a borrowed
 * interval, compared with the general run in values, order and key sets, and exactly in what is handed out.
 */
export const openingCoverageReplayScenes: readonly (readonly [string, ReplayScene])[] = [
  // A203: boxes A (preorder 2) and B (10), then tail fields; the last Solve borrows B's segment after A's load start.
  ['borrowedLoadStartAfterClosing', {
    schema: {
      type: 'object',
      properties: {
        closedA: { type: 'boolean' }, boxA: box(1),
        m0: { type: 'number' }, m1: { type: 'number' }, m2: { type: 'number' }, m3: { type: 'number' }, m4: { type: 'number' }, m5: { type: 'number' },
        closedB: { type: 'boolean' }, boxB: box(2),
        ...tail,
      },
      allOf: [closes('A'), closes('B')],
    },
    value: { closedA: true, closedB: true, boxA: { q: 'a' }, boxB: { q: 'b' } },
    operations: [
      { kind: 'write', path: '/closedB', value: false },
      { kind: 'write', path: '/closedA', value: false },
      { kind: 'write', path: '/closedA', value: true },
    ],
  }],
  ['an opening inside an array item', {
    schema: {
      type: 'object',
      properties: {
        rows: { type: 'array', items: { type: 'object', properties: { closedA: { type: 'boolean' }, boxA: box(1) }, allOf: [closes('A')] } },
        ...tail,
      },
    },
    value: { rows: Array.from({ length: 4 }, () => ({ closedA: true, boxA: { q: 'a' } })) },
    operations: [
      { kind: 'write', path: '/rows/2/closedA', value: false },
      { kind: 'write', path: '/t3', value: 3 },
    ],
  }],
  ['two openings in one operation by one parent write', {
    schema: {
      type: 'object',
      properties: {
        holder: {
          type: 'object',
          properties: { closedA: { type: 'boolean' }, boxA: box(1), closedB: { type: 'boolean' }, boxB: box(2) },
          allOf: [closes('A'), closes('B')],
        },
        rows: list, ...tail,
      },
    },
    value: { holder: { closedA: true, closedB: true, boxA: { q: 'a' }, boxB: { q: 'b' } }, rows: items },
    operations: [
      { kind: 'write', path: '/holder', value: { closedA: false, closedB: false, boxA: { q: 'a' }, boxB: { q: 'b' } } },
      { kind: 'write', path: '/rows/2/a', value: 20 },
    ],
  }],
  ['a scope holding a dormant winner', {
    schema: {
      type: 'object',
      properties: {
        closedA: { type: 'boolean' },
        boxA: {
          type: 'object',
          properties: { kind: { type: 'string', enum: ['n', 's'] } },
          oneOf: [
            { properties: { kind: { const: 'n' }, x: { type: 'number' } } },
            { properties: { kind: { const: 's' }, y: { type: 'string' } } },
          ],
        },
        rows: list, ...tail,
      },
      allOf: [closes('A')],
    },
    value: { closedA: true, boxA: { kind: 'n', x: 1 }, rows: items },
    operations: [
      { kind: 'write', path: '/closedA', value: false },
      { kind: 'write', path: '/rows/1/a', value: 10 },
      { kind: 'write', path: '/t2', value: 2 },
    ],
  }],
  ['open, close, open', {
    schema: { type: 'object', properties: { closedA: { type: 'boolean' }, boxA: box(1), rows: list, ...tail }, allOf: [closes('A')] },
    value: { closedA: true, boxA: { q: 'a' }, rows: items },
    operations: [
      { kind: 'write', path: '/closedA', value: false },
      { kind: 'write', path: '/closedA', value: true },
      { kind: 'write', path: '/closedA', value: false },
      { kind: 'write', path: '/rows/4/a', value: 40 },
    ],
  }],
  ['a pointer claimed before the load start and dormant after', {
    schema: {
      type: 'object',
      properties: { kind: { type: 'string', enum: ['n', 's'] }, closedA: { type: 'boolean' }, boxA: box(1), rows: list, ...tail },
      allOf: [closes('A')],
      oneOf: [
        { properties: { kind: { const: 'n' }, t1: { type: 'number' } } },
        { properties: { kind: { const: 's' }, t1: { type: 'number', default: 5 } } },
      ],
    },
    value: { kind: 'n', closedA: true, boxA: { q: 'a' }, rows: items, t1: 1 },
    operations: [
      { kind: 'write', path: '/closedA', value: false },
      { kind: 'write', path: '/rows/2/a', value: 20 },
      { kind: 'write', path: '/t4', value: 4 },
    ],
  }],
  ['a subtree reset beside an open box', {
    schema: { type: 'object', properties: { closedA: { type: 'boolean' }, boxA: box(1), rows: list, ...tail }, allOf: [closes('A')] },
    value: { closedA: true, boxA: { q: 'a' }, rows: items },
    operations: [
      { kind: 'write', path: '/closedA', value: false },
      { kind: 'reset', path: '/rows' },
      { kind: 'write', path: '/t0', value: 7 },
    ],
  }],
  // Proposition 2's dispute: a dormant first occurrence owning terminal, then a live one owning nothing.
  ['a dormant first occurrence owning terminal, then a live one owning nothing', {
    schema: {
      type: 'object',
      properties: { kind: { type: 'string', enum: ['t', 'b'] }, closedA: { type: 'boolean' }, boxA: box(1), rows: list },
      allOf: [closes('A')],
      oneOf: [
        { properties: { kind: { const: 't' }, shared: { type: 'object', options: { terminal: true } } } },
        { properties: { kind: { const: 'b' }, shared: { type: 'object', properties: { v: { type: 'number' } } } } },
      ],
    },
    value: { kind: 'b', closedA: true, boxA: { q: 'a' }, rows: items, shared: { v: 1 } },
    operations: [
      { kind: 'write', path: '/closedA', value: false },
      { kind: 'write', path: '/rows/3/a', value: 30 },
      { kind: 'write', path: '/shared/v', value: 2 },
    ],
  }],
  // Proposition 4: a kept terminal slot under a branch projection across three operations.
  ['a kept terminal slot under a branch projection across three operations', {
    schema: {
      type: 'object',
      properties: {
        branch: { type: 'object', properties: { keep: { type: 'object', options: { terminal: true } }, n: { type: 'number' } } },
        closedA: { type: 'boolean' }, boxA: box(1), rows: list,
      },
      allOf: [closes('A')],
    },
    value: { branch: { keep: { raw: [1, 2] }, n: 0 }, closedA: true, boxA: { q: 'a' }, rows: items },
    operations: [
      { kind: 'write', path: '/branch/n', value: 1 },
      { kind: 'write', path: '/closedA', value: false },
      { kind: 'write', path: '/branch/n', value: 2 },
    ],
  }],
  // Decision 5's guard: after the load start, only dormant occurrences.
  ['a dormant-only range after the load start', {
    schema: {
      type: 'object',
      properties: { kind: { type: 'string', enum: ['n', 's'] }, rows: list, closedA: { type: 'boolean' }, boxA: box(1) },
      allOf: [closes('A')],
      oneOf: [
        { properties: { kind: { const: 'n' }, z: { type: 'number' } } },
        { properties: { kind: { const: 's' }, z: { type: 'number', default: 3 }, w: { type: 'string' } } },
      ],
    },
    value: { kind: 'n', closedA: true, boxA: { q: 'a' }, rows: items, z: 1 },
    operations: [
      { kind: 'write', path: '/closedA', value: false },
      { kind: 'write', path: '/rows/0/a', value: 9 },
    ],
  }],
];
