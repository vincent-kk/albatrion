import type { AuthoredSchema } from '../../../../types/jsonSchema';
import type { ReplayOperation, ReplayScene } from './types';

/** A record carrying a formula, a field that is not live and an inner gate that opens per record. */
const record: AuthoredSchema = {
  type: 'object',
  properties: {
    a: { type: 'number' },
    twice: { type: 'number', controls: { derived: '../a * 2' } },
    g: { type: 'boolean' },
    hidden: { type: 'number', default: 5, controls: { active: '../g === true' } },
    note: { type: 'string', default: 'n' },
  },
};

const rows = (count: number) => Array.from({ length: count }, (_, a) => ({ a, g: a % 3 === 0 }));

/** @param operations - Edits after mount. @returns Sixteen records under an array with a trailing sibling. */
function recordsScene(operations: readonly ReplayOperation[]): ReplayScene {
  return {
    schema: { type: 'object', properties: { rows: { type: 'array', items: record }, tail: { type: 'number' } } },
    value: { rows: rows(16), tail: 1 },
    operations,
  };
}

/** Sixteen inserts at positions other than the front, then a front insert. */
const scatteredInserts: ReplayOperation[] = [
  ...Array.from({ length: 16 }, (_, step): ReplayOperation => ({
    kind: 'insert', path: '/rows', index: 1 + ((step * 7) % (16 + step)), value: { a: 100 + step, g: step % 2 === 0 },
  })),
  { kind: 'insert', path: '/rows', index: 0, value: { a: -1, g: true } },
  { kind: 'write', path: '/rows/5/a', value: 55 },
];

/** Swap items 0 and 2 of three, then move item 2 to the front. */
const swapThenMove: ReplayOperation[] = [
  { kind: 'move', path: '/items', from: 0, to: 2 },
  { kind: 'move', path: '/items', from: 1, to: 0 },
  { kind: 'move', path: '/items', from: 2, to: 0 },
];

/**
 * @param item - Schema shared by the three items, so every ordinal has the same preorder width
 * @param value - Builds item k
 * @returns Three items whose ordinals change occupants without changing shape.
 */
function equalShapeScene(item: AuthoredSchema, value: (k: number) => unknown): ReplayScene {
  return {
    schema: { type: 'object', properties: { items: { type: 'array', items: item }, tail: { type: 'string' } } },
    value: { items: [0, 1, 2].map(value), tail: 't' },
    operations: swapThenMove,
  };
}

/** A field that is never active beside a list that grows at its front, after a load or after the record's strategy opens. */
const dormantBesideList = (closed: boolean, opening: readonly ReplayOperation[]): ReplayScene => ({
  schema: {
    type: 'object',
    properties: {
      closed: { type: 'boolean' },
      list: { type: 'array', items: { type: 'string' } },
      rec: {
        type: 'object',
        properties: { a: { type: 'string', controls: { active: false } }, b: { type: 'string' } },
      },
    },
    allOf: [{ controls: { active: './closed === true' }, properties: { rec: { options: { terminal: true } } } }],
  },
  value: { closed, list: ['p', 'q'], rec: { a: 'x', b: 'y' } },
  operations: [...opening, { kind: 'insert', path: '/list', index: 0, value: 'front' }, { kind: 'write', path: '/list/2', value: 'z' }],
});

/** Shapes whose forwarded intervals shift or arrive out of predecessor order. */
export const orderShiftReplayScenes: readonly (readonly [string, ReplayScene])[] = [
  ['array front insert over records with formulas and fields that are not live', recordsScene([
    { kind: 'insert', path: '/rows', index: 0, value: { a: -1, g: true } },
    { kind: 'write', path: '/rows/4/g', value: true },
  ])],
  ['array front insert after sixteen inserts elsewhere', recordsScene(scatteredInserts)],
  ['array moves forwarding intervals out of predecessor order', recordsScene([
    { kind: 'move', path: '/rows', from: 2, to: 12 },
    { kind: 'move', path: '/rows', from: 14, to: 1 },
    { kind: 'remove', path: '/rows', index: 7 },
    { kind: 'move', path: '/rows', from: 0, to: 14 },
  ])],
  ['equal-shape items swapped and moved with plain strings', equalShapeScene(
    { type: 'object', properties: { x: { type: 'string' }, y: { type: 'string' } } },
    (k) => ({ x: `x${k}`, y: `y${k}` }),
  )],
  ['equal-shape items swapped and moved with a formula and a field that is not live', equalShapeScene(record, (k) => ({ a: k, g: k === 1 }))],
  ['equal-shape items swapped and moved with nested children that could be borrowed', equalShapeScene(
    {
      type: 'object',
      properties: {
        x: { type: 'string' },
        y: { type: 'string' },
        inner: { type: 'object', properties: { p: { type: 'string' }, q: { type: 'string', default: 'd' } } },
      },
    },
    (k) => ({ x: `x${k}`, y: `y${k}`, inner: { p: `p${k}` } }),
  )],
  ['front insert beside a dormant field after a load', dormantBesideList(false, [])],
  ['front insert beside a dormant field after a strategy opening', dormantBesideList(true, [
    { kind: 'write', path: '/closed', value: false },
  ])],
];
