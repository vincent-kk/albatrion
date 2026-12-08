import type { AuthoredSchema } from '../../../../types/jsonSchema';
import type { ReplayOperation, ReplayScene } from './types';

/** A list beside the shape under test, so its untouched items stay borrowable. */
const list: AuthoredSchema = { type: 'array', items: { type: 'object', properties: { a: { type: 'number' } } } };
const items = Array.from({ length: 6 }, (_, a) => ({ a }));
/**
 * @param holder - Schema of the object holding the shape under test
 * @param value - Its initial value
 * @param operations - Edits after mount
 * @returns The shape inside `holder`, beside a list and a scalar sibling.
 */
const beside = (holder: AuthoredSchema, value: unknown, operations: readonly ReplayOperation[]): ReplayScene => ({
  schema: { type: 'object', properties: { holder, rows: list, sibling: { type: 'number' } } },
  value: { holder: value, rows: items, sibling: 0 },
  operations,
});
/** One model sub-object given to two fields. */
const shared = { k: 1 };

/**
 * Rule R's scenes (design section 4): borrowed readings that carry a terminal source with attachments, a field that
 * closes, a raw terminal value replaced by an equal object, and two fields sharing one model sub-object.
 */
export const borrowedContentReplayScenes: readonly (readonly [string, ReplayScene])[] = [
  ['a record turning terminal under a root write that also edits the list', {
    schema: {
      type: 'object',
      properties: {
        closed: { type: 'boolean' },
        list: { type: 'array', items: { type: 'string' } },
        rec: { type: 'object', properties: { a: { type: 'string' }, b: { type: 'string', default: 'd' } } },
        after: { type: 'string', controls: { derived: '((c) => String(c))(./closed)' } },
      },
      allOf: [{ controls: { active: './closed === true' }, properties: { rec: { options: { terminal: true } } } }],
    },
    value: { closed: false, list: ['p', 'q'], rec: { a: 'x' } },
    operations: [
      { kind: 'write', path: '', value: { closed: true, list: ['front', 'p', 'q'], rec: { a: 'x' } } },
      { kind: 'write', path: '/list/1', value: 'z' },
      { kind: 'reset', path: '' },
      { kind: 'write', path: '/closed', value: true },
      { kind: 'write', path: '/list/0', value: 'w' },
    ],
  }],
  ['a record turning terminal beside a list that grows', {
    schema: {
      type: 'object',
      properties: {
        closed: { type: 'boolean' },
        list: { type: 'array', items: { type: 'string' } },
        rec: { type: 'object', properties: { a: { type: 'string' }, b: { type: 'string' } } },
      },
      allOf: [{ controls: { active: './closed === true' }, properties: { rec: { options: { terminal: true } } } }],
    },
    value: { closed: false, list: ['p', 'q'], rec: { a: 'x', b: 'y' } },
    operations: [
      { kind: 'write', path: '/closed', value: true },
      { kind: 'insert', path: '/list', index: 0, value: 'front' },
      { kind: 'write', path: '/list/2', value: 'z' },
      { kind: 'write', path: '/rec', value: { a: 'x2', b: 'y' } },
      { kind: 'write', path: '/list/0', value: 'w' },
    ],
  }],
  ['raw terminal value replaced by an equal object', {
    schema: {
      type: 'object',
      properties: {
        rows: { type: 'array', items: { type: 'object', properties: { a: { type: 'number' }, box: { type: 'object', options: { terminal: true } } } } },
        sibling: { type: 'number' },
      },
    },
    value: { rows: Array.from({ length: 6 }, (_, a) => ({ a, box: { k: a } })), sibling: 0 },
    operations: [
      { kind: 'write', path: '/sibling', value: 1 },
      { kind: 'write', path: '/rows/2/box', value: { k: 2 } },
      { kind: 'write', path: '/sibling', value: 2 },
      { kind: 'write', path: '/rows/2/box', value: { k: 2, extra: undefined } },
      { kind: 'write', path: '/sibling', value: 3 },
    ],
  }],
  ['two nodes sharing one model sub-object across a borrow', {
    schema: {
      type: 'object',
      properties: {
        left: { type: 'object', properties: { k: { type: 'number' } } },
        right: { type: 'object', properties: { k: { type: 'number' } } },
        rows: list,
        sibling: { type: 'number' },
      },
    },
    value: { left: shared, right: shared, rows: items, sibling: 0 },
    operations: [
      { kind: 'write', path: '/sibling', value: 1 },
      { kind: 'insert', path: '/rows', index: 0, value: { a: -1 } },
      { kind: 'write', path: '/left/k', value: 2 },
      { kind: 'write', path: '/sibling', value: 2 },
      { kind: 'write', path: '/right/k', value: 3 },
    ],
  }],
  // A type list naming both object and array stores the box's children split by container (storage 'split'), so its
  // layout source is assembled from the stores, not the raw value; sibling writes borrow the box and rebuild it.
  ['a split-layout box rebuilt in a borrowed interval', {
    schema: {
      type: 'object',
      properties: {
        box: { type: ['object', 'array'], properties: { a: { type: 'number' } }, items: { type: 'number' } },
        rows: list,
        sibling: { type: 'number' },
      },
    },
    value: { box: { a: 1 }, rows: items, sibling: 0 },
    operations: [
      { kind: 'write', path: '/sibling', value: 1 },
      { kind: 'write', path: '/rows/1/a', value: 9 },
      { kind: 'write', path: '/sibling', value: 2 },
    ],
  }],
];

/**
 * Scenes of this file whose form names a virtual group like a real property of the same object: construction
 * refuses them (FormErrorCode.VirtualNameConflict), so they leave every replay corpus and are asserted refused.
 */
export const borrowedContentVirtualNameConflicts: readonly (readonly [string, ReplayScene])[] = [
  ['a borrowed terminal source with an injection, then resets and sibling writes', beside({
    type: 'object',
    properties: {
      x: { type: 'string', controls: { injectTo: (value: unknown) => ({ '../tag': `t${String(value)}` }) } },
      a: { type: 'number' }, b: { type: 'string' }, tag: { type: 'string' },
    },
    options: { virtual: { x: { fields: ['a', 'b'] } } },
  }, { x: 'scalar', a: 1, b: 'two' }, [
    { kind: 'write', path: '/sibling', value: 1 },
    { kind: 'reset', path: '' },
    { kind: 'write', path: '/rows/1/a', value: 10 },
    { kind: 'write', path: '', value: { holder: { x: 'scalar', a: 1, b: 'two' }, rows: [...items, { a: 6 }], sibling: 2 } },
    { kind: 'reset', path: '' },
    { kind: 'write', path: '/holder/a', value: 5 },
    { kind: 'write', path: '/sibling', value: 3 },
  ])],
];
