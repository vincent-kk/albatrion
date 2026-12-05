import type { ReplayScene } from './types';

/** Flags observed across positional, contextual and diagnostic changes. */
export const flagInfluenceScenes: readonly (readonly [string, ReplayScene])[] = [
  ['reads its parent across the trimming boundary', {
    schema: {
      type: 'object',
      properties: {
        rows: {
          type: 'array',
          options: { omitTrailingEmpty: true },
          items: {
            type: 'object',
            options: { omitEmpty: true },
            properties: {
              value: { type: 'string', options: { omitEmpty: true }, controls: { visible: '../ !== undefined' } },
            },
          },
        },
      },
    },
    value: { rows: [{ value: 'first' }, { value: 'last' }] },
    operations: [
      { kind: 'write', path: '/rows/1/value', value: '' },
      { kind: 'write', path: '/rows/1/value', value: 'back' },
    ],
  }],
  ['reads a different record and ignores a separate scalar edit', {
    schema: {
      type: 'object',
      properties: {
        unrelated: { type: 'number' },
        rows: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              value: { type: 'number' },
              display: { type: 'string', controls: { visible: '../../0/value === 1 || ../../0/value === 3' } },
            },
          },
        },
      },
    },
    value: { unrelated: 0, rows: [{ value: 1, display: 'one' }, { value: 2, display: 'two' }] },
    operations: [
      { kind: 'write', path: '/unrelated', value: 1 },
      { kind: 'write', path: '/rows/0/value', value: 0 },
      { kind: 'write', path: '/rows/0/value', value: 3 },
    ],
  }],
  ['reruns a context expression on unrelated edits and context changes', {
    schema: {
      type: 'object',
      properties: {
        unrelated: { type: 'number' },
        display: { type: 'string', controls: { visible: '@.role' } },
      },
    },
    value: { unrelated: 0, display: 'kept' },
    context: { role: false },
    operations: [
      { kind: 'write', path: '/unrelated', value: 1 },
      { kind: 'context', value: { role: true } },
      { kind: 'write', path: '/unrelated', value: 2 },
    ],
  }],
  ['retries an error in order and clears it after recovery', {
    schema: {
      type: 'object',
      properties: {
        unrelated: { type: 'number' },
        first: { type: 'string', controls: { visible: '@.show("first")' } },
        second: { type: 'string', controls: { visible: '@.show("second")' } },
      },
    },
    value: { unrelated: 0, first: 'a', second: 'b' },
    context: { show: () => true },
    recordOperationErrors: true,
    operations: [
      { kind: 'context', value: { show: (name: unknown) => { throw new Error(String(name)); } } },
      { kind: 'write', path: '/unrelated', value: 1 },
      { kind: 'context', value: { show: () => true } },
      { kind: 'context', value: { show: (name: unknown) => { throw new Error(String(name)); } } },
    ],
  }],
];
