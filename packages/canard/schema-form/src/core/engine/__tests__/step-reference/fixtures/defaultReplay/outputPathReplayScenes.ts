import type { ReplayScene } from './types';

/** An empty child is omitted while its array position receives a fresh object. */
const nestedItem = {
  type: 'object',
  options: { omitEmpty: true },
  properties: {
    body: {
      type: 'object',
      options: { omitEmpty: true },
      properties: { leaf: { type: 'string', options: { omitEmpty: true } } },
    },
    caption: { type: 'string', options: { omitEmpty: true } },
  },
} as const;

/** Preserve both visible and trimmed observations while one suffix is cleared. */
const trimmedSiblings: ReplayScene = {
  schema: {
    type: 'object',
    properties: {
      entries: {
        type: 'array',
        options: { omitTrailingEmpty: true },
        items: nestedItem,
      },
    },
  },
  value: { entries: [
    { body: { leaf: 'left' } },
    { body: { leaf: '' } },
    { body: { leaf: 'right' } },
    { body: { leaf: '' } },
  ] },
  operations: [
    { kind: 'write', path: '/entries/0/caption', value: 'neighbour edited' },
    { kind: 'write', path: '/entries/2/body/leaf', value: '' },
    { kind: 'write', path: '/entries/2/body/leaf', value: 'right again' },
  ],
  latePaths: ['/entries', '/entries/1', '/entries/1/body', '/entries/2', '/entries/3'],
};

/** Apply trimming to both the outer and the inner arrays around an omitted object. */
const nestedTrim: ReplayScene = {
  schema: {
    type: 'object',
    properties: {
      rows: {
        type: 'array',
        options: { omitTrailingEmpty: true },
        items: {
          type: 'array',
          options: { omitTrailingEmpty: true, omitEmpty: false },
          items: nestedItem,
        },
      },
    },
  },
  value: { rows: [
    [{ body: { leaf: 'keep' } }, {}, {}, {}],
    [{ body: { leaf: '' } }, {}, {}],
    [{ body: { leaf: '' } }, {}, { body: { leaf: 'trim later' } }],
  ] },
  operations: [
    { kind: 'write', path: '/rows/0/0/caption', value: 'left changed' },
    { kind: 'write', path: '/rows/2/2/body/leaf', value: '' },
    { kind: 'write', path: '/rows/1/0/caption', value: '' },
    { kind: 'write', path: '/rows/2/2/body/leaf', value: 'restored' },
  ],
  latePaths: ['/rows', '/rows/1/0', '/rows/1/0/body', '/rows/2', '/rows/2/1'],
};

/** Move the trimming end across established groups while every unchanged prefix stays installed. */
const trimmingAcrossInterval: ReplayScene = {
  schema: trimmedSiblings.schema,
  value: { entries: Array.from({ length: 16 }, (_, index) => ({
    body: { leaf: index % 4 === 3 ? String(index) : '' },
  })) },
  operations: [
    { kind: 'write', path: '/entries/7/body/leaf', value: 'middle' },
    { kind: 'write', path: '/entries/15/body/leaf', value: '' },
    { kind: 'write', path: '/entries/11/body/leaf', value: '' },
    { kind: 'write', path: '/entries/15/body/leaf', value: 'last' },
  ],
  latePaths: ['/entries/10', '/entries/10/body', '/entries/11', '/entries/14', '/entries/15'],
};

/** Visibility, exact slot aliases and parent observations across trimming changes. */
export const outputPathReplayScenes: readonly (readonly [string, ReplayScene])[] = [
  ['a neighbour edit recreates an empty object before the suffix trims', trimmedSiblings],
  ['two levels of trimming enclose an omitted object', nestedTrim],
  ['the trimming end crosses unchanged borrowed positions', trimmingAcrossInterval],
];

