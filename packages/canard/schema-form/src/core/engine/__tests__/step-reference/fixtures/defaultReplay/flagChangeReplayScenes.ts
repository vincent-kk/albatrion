import type { ReplayScene } from './types';

/** A tuple whose items past the prefix have no template, and a string field with a flag reading the tuple. */
const tupleWith = (flag: Record<string, string>, items?: object): ReplayScene['schema'] => ({
  type: 'object',
  properties: {
    tuple: { type: 'array', prefixItems: [{ type: 'string' }], ...(items && { items }) },
    flag: { type: 'string', controls: flag },
  },
});

/**
 * Flag scenes of the source-edit extent (design-s7-u4-flag-changes-final.md, Decision 4), each judged against a
 * fresh mount of its final output. `red` marks the routes the witness run found stale on the tip; the rest guard
 * routes the run found fresh or did not check.
 */
export const flagChangeReplayScenes: readonly (readonly [string, ReplayScene, 'red' | 'guard' | 'unchecked'])[] = [
  ['update of an untemplated extra', {
    schema: tupleWith({ visible: '../tuple/1 === "go"' }), value: { tuple: ['a', 'stop'], flag: 'x' },
    operations: [{ kind: 'update', path: '/tuple', index: 1, value: 'go' }],
  }, 'red'],
  ['remove shifting an untemplated extra', {
    schema: tupleWith({ visible: '../tuple/1 === "go"' }), value: { tuple: ['a', 'stop', 'go'], flag: 'x' },
    operations: [{ kind: 'remove', path: '/tuple', index: 1 }],
  }, 'red'],
  ['insert shifting an untemplated extra', {
    schema: tupleWith({ visible: '../tuple/2 === "stop"' }), value: { tuple: ['a', 'stop', 'go'], flag: 'x' },
    operations: [{ kind: 'insert', path: '/tuple', index: 1, value: 'x' }],
  }, 'red'],
  ['update of an untemplated object extra', {
    schema: tupleWith({ visible: '../tuple/1/b === "go"' }), value: { tuple: ['a', { b: 'stop' }], flag: 'x' },
    operations: [{ kind: 'update', path: '/tuple', index: 1, value: { b: 'go' } }],
  }, 'red'],
  ['setValue of the whole tuple', {
    schema: tupleWith({ visible: '../tuple/1 === "go"' }), value: { tuple: ['a', 'stop'], flag: 'x' },
    operations: [{ kind: 'write', path: '/tuple', value: ['a', 'go'] }],
  }, 'guard'],
  ['setValue of the whole root', {
    schema: tupleWith({ visible: '../tuple/1 === "go"' }), value: { tuple: ['a', 'stop'], flag: 'x' },
    operations: [{ kind: 'write', path: '', value: { tuple: ['a', 'go'], flag: 'x' } }],
  }, 'guard'],
  ['push creating the read item', {
    schema: tupleWith({ visible: '../tuple/2 === "go"' }), value: { tuple: ['a', 'stop'], flag: 'x' },
    operations: [{ kind: 'push', path: '/tuple', value: 'go' }],
  }, 'guard'],
  ['update of a templated item with an untemplated field', {
    schema: tupleWith({ visible: '../tuple/1/b === "go"' }, { type: 'object', properties: { a: { type: 'string' } } }),
    value: { tuple: ['a', { a: 'k', b: 'stop' }], flag: 'x' },
    operations: [{ kind: 'update', path: '/tuple', index: 1, value: { a: 'k', b: 'go' } }],
  }, 'guard'],
  ['update of the templated prefix item', {
    schema: tupleWith({ visible: '../tuple/0 === "go"' }), value: { tuple: ['a', 'stop'], flag: 'x' },
    operations: [{ kind: 'update', path: '/tuple', index: 0, value: 'go' }],
  }, 'guard'],
  ['pop removing the read extra', {
    schema: tupleWith({ visible: '../tuple/2 === "go"' }), value: { tuple: ['a', 'stop', 'go'], flag: 'x' },
    operations: [{ kind: 'pop', path: '/tuple' }],
  }, 'unchecked'],
  ['clear removing the read extra', {
    schema: tupleWith({ visible: '../tuple/1 === "stop"' }), value: { tuple: ['a', 'stop'], flag: 'x' },
    operations: [{ kind: 'clear', path: '/tuple' }],
  }, 'unchecked'],
  ['readOnly reading an updated extra', {
    schema: tupleWith({ readOnly: '../tuple/1 === "go"' }), value: { tuple: ['a', 'stop'], flag: 'x' },
    operations: [{ kind: 'update', path: '/tuple', index: 1, value: 'go' }],
  }, 'unchecked'],
  ['disabled reading an updated extra', {
    schema: tupleWith({ disabled: '../tuple/1 === "go"' }), value: { tuple: ['a', 'stop'], flag: 'x' },
    operations: [{ kind: 'update', path: '/tuple', index: 1, value: 'go' }],
  }, 'unchecked'],
  ['a deeper tuple', {
    schema: {
      type: 'object',
      properties: {
        outer: { type: 'object', properties: { tuple: { type: 'array', prefixItems: [{ type: 'string' }] } } },
        flag: { type: 'string', controls: { visible: '../outer/tuple/1 === "go"' } },
      },
    },
    value: { outer: { tuple: ['a', 'stop'] }, flag: 'x' },
    operations: [{ kind: 'update', path: '/outer/tuple', index: 1, value: 'go' }],
  }, 'unchecked'],
  ['a derived value reading an updated extra', {
    schema: {
      type: 'object',
      properties: {
        tuple: { type: 'array', prefixItems: [{ type: 'string' }] },
        copy: { type: 'string', controls: { derived: '../tuple/1' } },
      },
    },
    value: { tuple: ['a', 'stop'] },
    operations: [{ kind: 'update', path: '/tuple', index: 1, value: 'go' }],
  }, 'unchecked'],
  ['an active condition reading an updated extra', {
    schema: {
      type: 'object',
      properties: {
        tuple: { type: 'array', prefixItems: [{ type: 'string' }] },
        gated: { type: 'string', default: 'g', controls: { active: '../tuple/1 === "go"' } },
      },
    },
    value: { tuple: ['a', 'stop'] },
    operations: [{ kind: 'update', path: '/tuple', index: 1, value: 'go' }],
  }, 'unchecked'],
];
