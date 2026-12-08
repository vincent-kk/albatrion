import type { ReplayScene } from './types';

/**
 * Scenes that would show a stale rank or stale types if a kept reading's rank or types differed in value from its
 * field's (rules N1 and N2): items shifted by an insert, a removal and a move while their readings are kept, a reissued
 * slot, a gate change on a kept reading, and owners placed after a property that is added conditionally.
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

/** An object sibling with nested object children, after the position where a gate or a group adds a property. */
const nested: ReplayScene['schema'] = {
  type: 'object',
  properties: { inner: { type: 'object', properties: { deep: { type: 'object', properties: { leaf: { type: 'string', default: 'x' } } } } } },
};

/**
 * Owners placed after a property that a gate, an active control, a branch or a virtual group adds, their nested
 * children borrowed. A named child's rank is its index among the union of its owner's candidate layouts, dormant ones
 * included, so these ranks hold still; they guard that the borrowed children keep equal ranks and order.
 */
export const rankShiftGuardScenes: readonly (readonly [string, ReplayScene])[] = [
  ['a gate adds a property before an object sibling with nested children, then a write leaving it untouched', {
    schema: {
      type: 'object',
      properties: { flag: { type: 'boolean', default: false }, obj: nested, other: { type: 'number' } },
      allOf: [{ if: { properties: { flag: { const: true } }, required: ['flag'] }, then: { properties: { pre: { type: 'string', default: 'p' } } } }],
    },
    value: { flag: false, obj: { inner: { deep: { leaf: 'y' } } }, other: 0 },
    operations: [
      { kind: 'write', path: '/flag', value: true },
      { kind: 'write', path: '/other', value: 1 },
      { kind: 'write', path: '/flag', value: false },
      { kind: 'write', path: '/other', value: 2 },
    ],
  }],
  ['an active property before an object sibling with nested children turns on, then a write leaving it untouched', {
    schema: {
      type: 'object',
      properties: {
        flag: { type: 'boolean', default: false },
        pre: { type: 'string', default: 'p', controls: { active: '../flag === true' } },
        obj: nested,
        other: { type: 'number' },
      },
    },
    value: { flag: false, obj: { inner: { deep: { leaf: 'y' } } }, other: 0 },
    operations: [
      { kind: 'write', path: '/flag', value: true },
      { kind: 'write', path: '/other', value: 1 },
      { kind: 'write', path: '/flag', value: false },
      { kind: 'write', path: '/other', value: 2 },
    ],
  }],
  ['a branch with a property before an object sibling is selected, then a write leaving the sibling untouched', {
    schema: {
      type: 'object',
      properties: { kind: { type: 'string', default: 'a' }, other: { type: 'number' } },
      oneOf: [
        { properties: { kind: { const: 'a' }, obj: nested } },
        { properties: { kind: { const: 'b' }, pre: { type: 'string', default: 'p' }, obj: nested } },
      ],
    },
    value: { kind: 'a', obj: { inner: { deep: { leaf: 'y' } } }, other: 0 },
    operations: [
      { kind: 'write', path: '/kind', value: 'b' },
      { kind: 'write', path: '/other', value: 1 },
      { kind: 'write', path: '/kind', value: 'a' },
      { kind: 'write', path: '/other', value: 2 },
    ],
  }],
  ['a virtual group over a gated field before an object sibling, then a write leaving the sibling untouched', {
    schema: {
      type: 'object',
      properties: {
        flag: { type: 'boolean', default: false },
        a: { type: 'string', default: 'p', controls: { active: '../flag === true' } },
        obj: nested,
        other: { type: 'number' },
      },
      options: { virtual: { group: { fields: ['a', 'other'] } } },
    },
    value: { flag: false, obj: { inner: { deep: { leaf: 'y' } } }, other: 0 },
    operations: [
      { kind: 'write', path: '/flag', value: true },
      { kind: 'write', path: '/other', value: 1 },
      { kind: 'write', path: '/flag', value: false },
      { kind: 'write', path: '/other', value: 2 },
    ],
  }],
];
