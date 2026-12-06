import type { ReplayScene } from './types';

/**
 * The smallest scenes whose warnings carry engine containers, so the taint judge reaches the two warning crossings:
 * the misfit warning's `expected.effective` (a multi-type field's `types`) and the gated-branch warning's
 * `details.branches`.
 */
export const taintReplayScenes: readonly (readonly [string, ReplayScene])[] = [
  ['a multi-type field given an object it cannot hold', {
    schema: { type: 'object', properties: { x: { type: ['string', 'number'] } } },
    value: { x: 'a' },
    operations: [{ kind: 'write', path: '/x', value: { nested: true } }],
  }],
  ['two gated oneOf branches active at once', {
    schema: {
      type: 'object',
      properties: { enabled: { type: 'boolean' } },
      oneOf: [
        { controls: { active: './enabled' }, properties: { a: { type: 'string' } } },
        { controls: { active: './enabled' }, properties: { b: { type: 'string' } } },
      ],
    },
    value: { enabled: false },
    operations: [{ kind: 'write', path: '/enabled', value: true }],
  }],
];
