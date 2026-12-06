import type { ReplayScene } from './types';

/** A held formula whose cleared cyclic-default key is the only edit marking its field during mount. */
const clearedCyclicKey = (): ReplayScene => {
  const cycle: { self?: object } = {};
  cycle.self = cycle;
  return {
    schema: {
      type: 'object',
      properties: {
        trigger: { type: 'number', default: 1 },
        target: {
          type: 'number',
          default: cycle,
          controls: { derived: '../trigger === 1 ? undefined : (() => { throw new Error("boom"); })()' },
        },
      },
    },
    value: {},
    recordOperationErrors: true,
    operations: [{ kind: 'write', path: '/trigger', value: 2 }],
  };
};

/** An unchanged tuple prefix whose only invalidation is the trim of its array to no output. */
const trimmedTuplePrefix: ReplayScene = {
  schema: {
    type: 'object',
    properties: {
      a: {
        type: 'array',
        options: { omitTrailingEmpty: true },
        prefixItems: [{ type: 'string', options: { omitEmpty: false }, controls: { derived: '""' } }],
        items: { type: 'string' },
      },
    },
  },
  value: { a: ['', 'x'] },
  operations: [{ kind: 'write', path: '/a/1', value: '' }],
};

/** Scenes whose changed field is marked by exactly one invalidation source of the solved view. */
export const soleInvalidationScenes: readonly (readonly [string, ReplayScene])[] = [
  ['a cleared cyclic-default key marks a held formula', clearedCyclicKey()],
  ['an array trimmed to no output marks its unchanged tuple prefix', trimmedTuplePrefix],];
