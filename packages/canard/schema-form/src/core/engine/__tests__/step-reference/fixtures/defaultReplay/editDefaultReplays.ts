import type { ReplayScene } from './types';

/** An explicit move uses the public remove and insert operations in order. */
const recordsReordered: ReplayScene = {
  schema: {
    type: 'object',
    properties: {
      rows: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            score: { type: 'number', default: 1 },
          },
        },
      },
    },
  },
  value: { rows: [{ id: 'a' }, { id: 'b' }, { id: 'c' }] },
  operations: [
    { kind: 'insert', path: '/rows', index: 0, value: { id: 'front' } },
    { kind: 'remove', path: '/rows', index: 2 },
    { kind: 'move', path: '/rows', from: 0, to: 2 },
  ],
};

/**
 * Change B's reading footprint when the first fill changes an auxiliary extent.
 * @param startsClosed - Whether the fill opens or withdraws the branch
 * @param latent - Whether B carries a wait without offering a proposal
 * @returns One load containing both graph boundaries
 */
function waitTransition(startsClosed: boolean, latent: boolean): ReplayScene {
  return {
    value: {},
    schema: {
      type: 'object',
      properties: {
        switch: { type: 'boolean', default: true },
        ...(!startsClosed && {
          acknowledge: {
            type: 'boolean',
            default: true,
            controls: { active: '../switch === true' },
          },
        }),
        X: { type: 'number' },
        A: { type: 'number' },
        B: { type: 'number' },
        bridge: {
          type: 'array',
          controls: {
            derived: startsClosed
              ? '../switch === true ? [{ child: 1 }] : []'
              : '../switch === true ? [] : [{ child: 1 }]',
          },
          items: {
            type: 'object',
            properties: {
              child: { type: 'number' },
              echo: { type: 'number', controls: { derived: '/A' } },
            },
          },
        },
      },
      allOf: [
        {
          controls: { active: latent ? './B !== 2' : './A !== 2 && ./B !== 2' },
          properties: { X: { default: 1 } },
        },
        {
          controls: { active: './B !== 2' },
          properties: { A: { default: 1 } },
        },
        {
          controls: {
            active: (latent ? 'false && ' : '') + './bridge/0/echo !== 2',
          },
          properties: { B: { default: 1 } },
        },
      ],
    },
  };
}

/** Structural array edits and graph edits driven by a fill in one load. */
export const editDefaultReplays = {
  recordsReordered,
  insertReciprocal: waitTransition(true, false),
  insertLatentReciprocal: waitTransition(true, true),
  deleteReciprocal: waitTransition(false, false),
};
