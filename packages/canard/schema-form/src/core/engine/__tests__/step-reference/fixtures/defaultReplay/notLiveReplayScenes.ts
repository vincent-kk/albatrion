import type { ReplayScene } from './types';

const width = 16;
const gated = Math.floor(width / 2);

/** An object that is not live holds records; one record's gate reads the written root scalar. */
const inactiveRecords: ReplayScene = {
  schema: {
    type: 'object',
    properties: {
      on: { type: 'boolean' },
      s: { type: 'string' },
      rows: {
        type: 'object',
        controls: { active: '../on === true' },
        properties: Object.fromEntries(Array.from({ length: width }, (_, ordinal) => ['r' + ordinal, {
          type: 'object',
          ...(ordinal === gated && { controls: { active: '../../s === "z"' } }),
          properties: { value: { type: 'number' }, kept: { type: 'string' } },
        }])),
      },
    },
  },
  value: {
    on: false, s: 's',
    rows: Object.fromEntries(Array.from({ length: width }, (_, ordinal) => ['r' + ordinal, { value: 1, kept: 'k' + ordinal }])),
  },
  operations: [
    { kind: 'write', path: '/s', value: 'w0' },
    { kind: 'write', path: '/s', value: 'z' },
    { kind: 'write', path: '/s', value: 'w1' },
    { kind: 'write', path: '/on', value: true },
    { kind: 'write', path: '/s', value: 'z' },
    { kind: 'write', path: `/rows/r${gated + 1}/value`, value: 2 },
    { kind: 'write', path: '/on', value: false },
    { kind: 'write', path: '/s', value: 'w2' },
  ],
};

/** Records each hold an inactive gated object with values beside writes elsewhere. */
const gatedInnerRecords: ReplayScene = {
  schema: {
    type: 'object',
    properties: {
      s: { type: 'string' },
      rows: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            value: { type: 'number' },
            g: { type: 'boolean' },
            inner: {
              type: 'object',
              controls: { active: '../g === true' },
              properties: { k: { type: 'string' }, m: { type: 'array', items: { type: 'number' } } },
            },
          },
        },
      },
    },
  },
  value: {
    s: 's',
    rows: Array.from({ length: width }, (_, ordinal) => ({ value: 1, g: false, inner: { k: 'k' + ordinal, m: [ordinal, 1] } })),
  },
  operations: [
    { kind: 'write', path: '/s', value: 'w0' },
    { kind: 'write', path: '/s', value: 'w1' },
    { kind: 'write', path: '/rows/3/value', value: 2 },
    { kind: 'write', path: '/rows/5/g', value: true },
    { kind: 'write', path: '/rows/5/inner/k', value: 'K' },
    { kind: 'write', path: '/rows/5/g', value: false },
    { kind: 'write', path: '/s', value: 'w2' },
  ],
};

/** Scenes whose unchanged intervals sit below a parent that is not live. */
export const notLiveReplayScenes: readonly (readonly [string, ReplayScene])[] = [
  ['records below an object that is not live', inactiveRecords],
  ['records holding inactive gated objects', gatedInnerRecords],
];
