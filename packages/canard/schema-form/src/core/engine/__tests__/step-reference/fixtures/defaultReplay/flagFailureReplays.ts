import type { ReplayScene } from './types';

/** Visibility and read-only readers whose input is published by a different gate. */
export const flagFailureReplays: readonly (readonly [string, ReplayScene])[] = [
  ['a context gate returns the value read by an unrelated visibility flag', {
    schema: {
      type: 'object',
      properties: {
        side: { type: 'object', properties: {
          x: { type: 'string', controls: { active: '(@).on === true' } },
        } },
        plain: { type: 'string', controls: { visible: "../side/x === 'v'" } },
      },
    },
    value: { side: { x: 'v' }, plain: 'R' },
    context: { on: false },
    operations: [{ kind: 'context', value: { on: true } }, { kind: 'context', value: { on: false } }],
  }],
  ['a write returns a sibling value read by nested literal-star flags', {
    schema: {
      type: 'object',
      properties: {
        side: { type: 'object', properties: {
          t: { type: 'string' },
          x: { type: 'string', controls: { active: "../t === 'on'" } },
        } },
        box: { type: 'object', properties: {
          '*': { type: 'string', controls: {
            visible: "../../side/x === 'v'", readOnly: "../../side/x === 'v'", disabled: "../../side/x === 'v'",
          } },
        } },
      },
    },
    value: { side: { t: 'off', x: 'v' }, box: { '*': 'R' } },
    operations: [{ kind: 'write', path: '/side/t', value: 'on' }, { kind: 'write', path: '/side/t', value: 'off' }],
  }],
  ['a returned array member supplies a remote read-only flag', {
    schema: {
      type: 'object',
      properties: {
        rows: { type: 'array', items: { type: 'object', properties: {
          t: { type: 'string' },
          x: { type: 'string', controls: { active: "../t === 'on'" } },
        } } },
        z: { type: 'string', controls: { readOnly: "../rows/0/x === 'v'" } },
      },
    },
    value: { rows: [{ t: 'off', x: 'v' }], z: 'R' },
    operations: [{ kind: 'write', path: '/rows/0/t', value: 'on' }, { kind: 'write', path: '/rows/0/t', value: 'off' }],
  }],
];
