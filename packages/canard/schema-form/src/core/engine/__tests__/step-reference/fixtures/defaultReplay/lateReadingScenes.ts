import type { ReplayScene } from './types';

/** An unchanged attached branch, with both a trimmed object item and an interior placeholder. */
const shapeSchema = {
    type: 'object',
    properties: {
      phase: { type: 'boolean' },
      carry: { type: 'string', controls: { injectTo: () => undefined, resetInteraction: false } },
      wrapper: {
        type: 'object',
        properties: {
          tail: {
            type: 'array',
            options: { omitTrailingEmpty: true },
            items: {
              type: 'object',
              options: { omitEmpty: true },
              properties: { leaf: { type: 'string', options: { omitEmpty: true } } },
            },
          },
        },
      },
    },
} as const;

const shape: ReplayScene = {
  schema: shapeSchema,
  value: { phase: false, carry: 'kept', wrapper: { tail: [{ leaf: '' }, { leaf: 'shown' }, { leaf: '' }] } },
  latePaths: ['/carry', '/wrapper', '/wrapper/tail', '/wrapper/tail/0', '/wrapper/tail/2'],
  recordOperationErrors: true,
};

/** Late observations across success, failed calculation and a refused cyclic write. */
export const lateReadingScenes: readonly (readonly [string, ReplayScene])[] = (() => {
  const first = { kind: 'write', path: '/phase', value: true } as const;
  const last = { kind: 'write', path: '/phase', value: false } as const;
  const cyclic: { child?: object } = {};
  cyclic.child = cyclic;
  const refusal = { kind: 'write', path: '', value: cyclic } as const;
  const failed: ReplayScene = {
    ...shape,
    schema: {
      ...shapeSchema,
      type: 'object',
      properties: {
        ...shapeSchema.properties,
        p: { type: ['string', 'number'] },
        copy: { type: ['string', 'number'], controls: { derived: '../p' } },
      },
      allOf: [
        { controls: { active: './phase === true && ./copy === 42' }, properties: { p: { type: 'string' } } },
        { controls: { active: './phase !== true || ./copy !== 42' }, properties: { p: { type: 'number' } } },
      ],
    },
    value: { phase: false, carry: 'kept', p: '42', wrapper: { tail: [{ leaf: '' }, { leaf: 'shown' }, { leaf: '' }] } },
    operations: [first, last],
  };
  const refusedDerived: ReplayScene = {
    ...shape,
    schema: {
      ...shapeSchema,
      properties: {
        ...shapeSchema.properties,
        computed: {
          type: 'object',
          controls: {
            derived: '../phase ? (() => { const cycle = {}; cycle.child = cycle; return cycle; })() : undefined',
          },
        },
      },
    },
    operations: [first, last],
  };
  return [
    ['successful middle Solve', { ...shape, operations: [first, last] }],
    ['failed middle Solve and restored predecessor', failed],
    ['derived refusal during middle Solve', refusedDerived],
    ['refused middle write and restored predecessor', { ...shape, operations: [refusal, first, last] }],
  ];
})();
