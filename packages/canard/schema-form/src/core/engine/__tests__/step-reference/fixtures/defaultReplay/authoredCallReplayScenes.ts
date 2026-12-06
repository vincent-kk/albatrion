import type { ReplayScene } from './types';

/**
 * Scenes that call authored functions with object arguments, so the handed-out call channel compares them with the
 * base: an `inactiveValue` resolver given the leaving object and its context, and a validator guard given the value.
 */
export const authoredCallReplayScenes: readonly (readonly [string, ReplayScene])[] = [
  ['an inactive value resolver receives the leaving object', {
    schema: {
      type: 'object',
      properties: { on: { type: 'boolean', default: true } },
      allOf: [{
        controls: { active: './on === true', inactiveValue: (value: unknown) => value },
        properties: { box: { type: 'object', properties: { a: { type: 'number' } } } },
      }],
    },
    value: { on: true, box: { a: 1 } },
    operations: [
      { kind: 'write', path: '/on', value: false },
      { kind: 'write', path: '/on', value: true },
    ],
  }],
  ['a validator guard receives the value object', {
    schema: {
      type: 'object',
      properties: { kind: { type: 'string', default: 'a' } },
      allOf: [{
        if: { properties: { kind: { const: 'a' } }, required: ['kind'] },
        then: { properties: { extra: { type: 'string', default: 'E' } } },
      }],
    },
    validator: {
      compile: () => () => null,
      compileGuard: () => (input) => Boolean(input && typeof input === 'object' && Reflect.get(input, 'kind') === 'a'),
    },
    value: undefined,
    operations: [
      { kind: 'write', path: '/kind', value: 'b' },
      { kind: 'write', path: '/kind', value: 'a' },
    ],
  }],
];
