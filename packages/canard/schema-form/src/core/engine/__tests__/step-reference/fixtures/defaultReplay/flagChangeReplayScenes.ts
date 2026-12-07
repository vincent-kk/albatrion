import type { ReplayScene } from './types';

/** A tuple whose items past the prefix have no template, and a string field with a flag reading the tuple. */
/** A container at /a holding the other kind's value, and a flag on a sibling reading one of its entries. */
const kindChange = (a: object, flag: string, extra?: Record<string, object>): ReplayScene['schema'] => ({
  type: 'object',
  properties: {
    a,
    flag: { type: 'string', controls: { visible: flag } },
    ...extra,
  },
});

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
 * routes the run found fresh or did not check; `merge` covers the merge write shapes of the prover's merge proof; `kind` covers a supplied ancestor whose container
 * kind changes under a descendant write, dropping the own entries a flag reads (a misfit value; an either-kind
 * layout has no node below the kind it does not hold, so no write reaches it).
 */
export const flagChangeReplayScenes: readonly (readonly [string, ReplayScene, 'red' | 'guard' | 'unchecked' | 'merge' | 'kind'])[] = [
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
  ['a merge of a nested object beside untouched siblings', {
    schema: {
      type: 'object',
      properties: {
        g: { type: 'object', properties: { a: { type: 'number' }, b: { type: 'number' } } },
        u: { type: 'number' },
        reader: { type: 'string', controls: { visible: '../g/a === 2' } },
        other: { type: 'string', controls: { visible: '../u === 1' } },
      },
    },
    value: { g: { a: 1, b: 1 }, u: 0, reader: 'x', other: 'x' },
    operations: [{ kind: 'write', path: '', value: { g: { a: 2 } }, merge: true }],
  }, 'merge'],
  ['a merge supplying an array read at an index', {
    schema: {
      type: 'object',
      properties: {
        arr: { type: 'array', items: { type: 'number' } },
        flag: { type: 'string', controls: { visible: '../arr/1 === 2' } },
      },
    },
    value: { arr: [1, 1], flag: 'x' },
    operations: [{ kind: 'write', path: '', value: { arr: [1, 2] }, merge: true }],
  }, 'merge'],
  ['a merge supplying undefined for a declared key', {
    schema: {
      type: 'object',
      properties: { k: { type: 'string' }, flag: { type: 'string', controls: { visible: '../k === "x"' } } },
    },
    value: { k: 'x', flag: 'x' },
    operations: [{ kind: 'write', path: '', value: { k: undefined }, merge: true }],
  }, 'merge'],
  ['a merge deleting an object extra', {
    schema: {
      type: 'object',
      properties: {
        obj: { type: 'object', properties: { d: { type: 'number' } } },
        flag: { type: 'string', controls: { visible: '../obj/e === "go"' } },
      },
    },
    value: { obj: { d: 1, e: 'go' }, flag: 'x' },
    operations: [{ kind: 'write', path: '/obj', value: { e: undefined }, merge: true }],
  }, 'merge'],
  ['a merge into an untemplated extra key', {
    schema: {
      type: 'object',
      properties: { flag: { type: 'string', controls: { visible: '../x/b === "go"' } } },
    },
    value: { x: { b: 'stop' }, flag: 'x' },
    operations: [{ kind: 'write', path: '', value: { x: { b: 'go' } }, merge: true }],
  }, 'merge'],
  ['a merge under a terminal boundary', {
    schema: {
      type: 'object',
      properties: {
        t: { type: 'object', properties: { a: { type: 'number' } }, options: { terminal: true } },
        flag: { type: 'string', controls: { visible: '../t/a === 2' } },
      },
    },
    value: { t: { a: 1 }, flag: 'x' },
    operations: [{ kind: 'write', path: '/t', value: { a: 2 }, merge: true }],
  }, 'merge'],
  ['a merge into a childless container', {
    schema: {
      type: 'object',
      properties: { c: { type: 'object' }, flag: { type: 'string', controls: { visible: '../c/z === 2' } } },
    },
    value: { c: { z: 1 }, flag: 'x' },
    operations: [{ kind: 'write', path: '/c', value: { z: 2 }, merge: true }],
  }, 'merge'],
  ['a write at /a/b replacing a misfit array at the object /a', {
    schema: kindChange({ type: 'object', properties: { b: { type: 'number' } } }, '../a/0 === 1'),
    value: { a: [1, 2], flag: 'x' },
    operations: [{ kind: 'write', path: '/a/b', value: 5 }],
  }, 'kind'],
  ['an injection at ../a/b replacing a misfit array at the object /a', {
    schema: kindChange({ type: 'object', properties: { b: { type: 'number' } } }, '../a/0 === 1', {
      src: { type: 'number', controls: { injectTo: (value: unknown) => ({ '../a/b': value }) } },
    }),
    value: { a: [1, 2], flag: 'x', src: 0 },
    operations: [{ kind: 'write', path: '/src', value: 5 }],
  }, 'kind'],
  ['a write at /a/0 replacing a misfit object at the tuple /a', {
    schema: kindChange({ type: 'array', prefixItems: [{ type: 'number' }] }, '../a/b === 1'),
    value: { a: { b: 1 }, flag: 'x' },
    operations: [{ kind: 'write', path: '/a/0', value: 7 }],
  }, 'kind'],
];
