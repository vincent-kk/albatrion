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
  },
};

/** @param operations - Edits after mount. @returns Twelve records under an array between two siblings. */
function recordsScene(operations: readonly ReplayOperation[]): ReplayScene {
  return {
    schema: {
      type: 'object',
      properties: { head: { type: 'number' }, rows: { type: 'array', items: record }, tail: { type: 'number' } },
    },
    value: { head: 0, rows: Array.from({ length: 12 }, (_, a) => ({ a, g: a % 4 === 0 })), tail: 1 },
    operations,
  };
}

/** Under a load: a live `x`, a dormant branch declaring the same `x` with a default, and a virtual field over it. */
const sharedPathSchema: AuthoredSchema = {
  type: 'object',
  properties: {
    open: { type: 'boolean' },
    x: { type: 'string' },
    y: { type: 'string', default: 'y0' },
    kept: { type: 'number', default: 3, controls: { active: '../open === true' } },
  },
  allOf: [{ controls: { active: './open === true' }, properties: { x: { type: 'string', default: 'dormant' } } }],
  options: { virtual: { pair: { fields: ['x', 'y'] } } },
};

/** The shapes the remaining order terms find hardest, before their rules are built. */
export const orderTermReplayScenes: readonly (readonly [string, ReplayScene])[] = [
  ['leaf writes visiting lifetimes in place among borrowed intervals', recordsScene([
    { kind: 'write', path: '/rows/5/a', value: 50 },
    { kind: 'write', path: '/rows/0/a', value: 70 },
    { kind: 'insert', path: '/rows', index: 3, value: { a: 30, g: true } },
    { kind: 'write', path: '/rows/11/g', value: true },
    { kind: 'write', path: '/rows/3/a', value: 31 },
  ])],
  ['a Solve that publishes nothing new followed by one that publishes', recordsScene([
    { kind: 'write', path: '/tail', value: 1 },
    { kind: 'write', path: '/rows/2/a', value: 2 },
    { kind: 'write', path: '/rows/2/a', value: 20 },
  ])],
  ['a move followed by a discovery that opens fields over the moved order', recordsScene([
    { kind: 'move', path: '/rows', from: 1, to: 9 },
    { kind: 'write', path: '/rows/9/g', value: true },
    { kind: 'move', path: '/rows', from: 9, to: 0 },
    { kind: 'write', path: '/rows/1/g', value: true },
  ])],
  ['under loads, a kept dormant field and a virtual field sharing a path with a live one', {
    schema: sharedPathSchema,
    value: { open: false, x: 'live', kept: 4 },
    operations: [
      { kind: 'write', path: '', value: { open: false, x: 'again', y: 'y1', kept: 6 } },
      { kind: 'write', path: '/open', value: true },
      { kind: 'reset', path: '' },
      { kind: 'write', path: '', value: { open: true, x: 'third' } },
    ],
  }],
  ['a slot retired and reissued at the tail between Solves', recordsScene([
    { kind: 'remove', path: '/rows', index: 11 },
    { kind: 'insert', path: '/rows', index: 11, value: { a: 99, g: true } },
    { kind: 'remove', path: '/rows', index: 11 },
    { kind: 'insert', path: '/rows', index: 11, value: { a: 98, g: false } },
  ])],
  ['a Solve borrowing nothing and one borrowing everything', recordsScene([
    { kind: 'write', path: '', value: { head: 5, rows: Array.from({ length: 12 }, (_, a) => ({ a: a + 100, g: a % 3 === 0 })), tail: 7 } },
    { kind: 'write', path: '/head', value: 6 },
    { kind: 'context', value: { unrelated: true } },
  ])],
];
