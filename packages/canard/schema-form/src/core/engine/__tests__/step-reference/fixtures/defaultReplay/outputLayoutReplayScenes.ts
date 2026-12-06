import { unionReplacementForm } from '../../../fixtures/unionReplacementForm';
import type { ReplayScene } from './types';

type Scene = readonly [string, ReplayScene];

const narrow = (type: 'array' | 'object', p: unknown): ReplayScene => ({
  schema: {
    type: 'object',
    properties: {
      narrow: { type: 'boolean' },
      p: {
        type: ['object', 'array'],
        properties: { x: { type: 'number' } },
        items: { type: 'number' },
      },
    },
    allOf: [{
      controls: { active: './narrow === true' },
      properties: { p: type === 'object' ? { type: 'object' } : { type: 'array' } },
    }],
  },
  value: { narrow: false, p },
  operations: [
    { kind: 'write', path: '/narrow', value: true },
    { kind: 'write', path: '/narrow', value: false },
  ],
});

/** The authored branch pair used for stored-source withdrawal and return. */
const selection = {
  type: 'object',
  properties: {
    mode: { type: 'string' },
    p: {
      type: ['object', 'array'],
      properties: { x: { type: 'number' } },
      items: { type: 'number' },
    },
  },
  allOf: [
    { controls: { active: './mode === "a"' }, properties: { p: { type: 'array' } } },
    { controls: { active: './mode === "o"' }, properties: { p: { type: 'object' } } },
  ],
} satisfies ReplayScene['schema'];
const arrayWriter: ReplayScene['schema'] = {
  ...selection,
  properties: {
    ...selection.properties,
    indexWriter: {
      type: 'number',
      controls: { injectTo: (value: unknown) => ({ '/p/0': value }) },
    },
  },
};

const wholeWrite: ReplayScene = {
  schema: {
    type: 'object',
    properties: {
      asObject: { type: 'boolean' },
      value: {
        type: ['array', 'object'],
        items: { type: 'string' },
        properties: { a: { type: 'string' } },
        allOf: [
          { type: 'object', controls: { active: '#/asObject' } },
          { type: 'array', controls: { active: '!#/asObject' } },
        ],
      },
    },
  },
  value: { asObject: false, value: ['old'] },
  operations: [
    { kind: 'write', path: '/asObject', value: true },
    { kind: 'write', path: '/value', value: { a: 'q' } },
    { kind: 'write', path: '/asObject', value: false },
  ],
};

/** Same-size and moved layout boundaries from the transition and stored-source tests. */
export const outputLayoutReplayScenes: readonly Scene[] = [
  ['a held object is narrowed to array', narrow('array', { x: '2' })],
  ['a held array is narrowed to object', narrow('object', ['2'])],
  ['an array retains a misfit raw item on return', narrow('object', [1, 'bad'])],
  ['a held named source returns after array replacement', {
    schema: selection, value: unionReplacementForm.data,
    operations: [
      { kind: 'write', path: '/p', value: [3] },
      { kind: 'write', path: '/mode', value: 'o' },
      { kind: 'write', path: '/mode', value: 'a' },
    ],
  }],
  ['a named child replaces an array envelope', {
    schema: selection, value: { mode: 'a', p: [1, 2] },
    operations: [
      { kind: 'write', path: '/mode', value: 'o' },
      { kind: 'write', path: '/p/x', value: 1 },
      { kind: 'write', path: '/mode', value: 'a' },
    ],
  }],
  ['an injected index replaces an object envelope', {
    schema: arrayWriter, value: { mode: 'o', p: { x: '2', y: 5 } },
    operations: [
      { kind: 'write', path: '/mode', value: 'a' },
      { kind: 'write', path: '/indexWriter', value: 7 },
      { kind: 'write', path: '/mode', value: 'o' },
    ],
  }],
  ['a whole-object replacement withdraws prior array membership', wholeWrite],
  ['a whole-object source from an empty numeric branch returns', {
    schema: {
      ...selection,
      properties: {
        ...selection.properties,
        p: { ...selection.properties.p, type: ['object', 'array', 'number'] },
      },
      allOf: [
        ...selection.allOf,
        { controls: { active: './mode === "n"' }, properties: { p: { type: 'number' } } },
      ],
    },
    value: { mode: 'n' },
    operations: [
      { kind: 'write', path: '/p', value: { x: 7, replacement: 6 } },
      { kind: 'write', path: '/mode', value: 'o' },
      { kind: 'write', path: '/mode', value: 'a' },
    ],
  }],
];
