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
];
