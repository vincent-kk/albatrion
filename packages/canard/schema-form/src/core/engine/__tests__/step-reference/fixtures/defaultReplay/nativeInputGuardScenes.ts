import type { ReplayScene } from './types';

/**
 * Scenes that would show a stale rank or stale types if a kept reading's rank or types differed in value from its
 * field's (rules N1 and N2 of the native-input removal): items shifted by an insert, a removal and a move while their
 * readings are kept, a reissued slot, and a gate change on a kept reading. The rank decides child re-projection.
 */
const rows: ReplayScene['schema'] = {
  type: 'object',
  properties: {
    rows: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          kind: { type: 'string', default: 'a' },
          box: { type: 'object', properties: { n: { type: 'number', default: 1 } } },
          note: { type: 'string', controls: { visible: '../kind === "a"' } },
        },
      },
    },
  },
};
const value = { rows: [{ kind: 'a', box: { n: 1 } }, { kind: 'b', box: { n: 2 } }, { kind: 'a', box: { n: 3 } }] };

export const nativeInputGuardScenes: readonly (readonly [string, ReplayScene])[] = [
  ['an insert shifts items whose readings are kept', {
    schema: rows, value,
    operations: [
      { kind: 'insert', path: '/rows', index: 0, value: { kind: 'b' } },
      { kind: 'write', path: '/rows/1/box/n', value: 10 },
    ],
  }],
  ['a removal shifts items whose readings are kept', {
    schema: rows, value,
    operations: [
      { kind: 'remove', path: '/rows', index: 0 },
      { kind: 'write', path: '/rows/0/box/n', value: 20 },
    ],
  }],
  ['a move shifts items whose readings are kept', {
    schema: rows, value,
    operations: [
      { kind: 'move', path: '/rows', from: 2, to: 0 },
      { kind: 'write', path: '/rows/1/kind', value: 'a' },
    ],
  }],
  ['a reissued slot after a removal and an insert at the same index', {
    schema: rows, value,
    operations: [
      { kind: 'remove', path: '/rows', index: 1 },
      { kind: 'insert', path: '/rows', index: 1, value: { kind: 'b', box: { n: 2 } } },
      { kind: 'write', path: '/rows/2/box/n', value: 30 },
    ],
  }],
  ['a gate change on a kept reading', {
    schema: {
      type: 'object',
      properties: { mode: { type: 'string', default: 'x' }, keep: { type: 'number', default: 1 } },
      allOf: [{
        if: { properties: { mode: { const: 'x' } }, required: ['mode'] },
        then: { properties: { a: { type: 'object', properties: { v: { type: 'number', default: 1 } } } } },
        else: { properties: { a: { type: 'array', items: { type: 'number' } } } },
      }],
    },
    value: { mode: 'x', keep: 2, a: { v: 2 } },
    operations: [
      { kind: 'write', path: '/mode', value: 'y' },
      { kind: 'write', path: '/mode', value: 'x' },
    ],
  }],
];
