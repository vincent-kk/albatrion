import type { ReplayScene } from './types';

/** Records whose formula reads only its own input. */
const schema: ReplayScene['schema'] = {
      type: 'object',
      properties: {
        outside: { type: 'number' },
        rows: { type: 'array', items: { type: 'object', properties: {
          input: { type: 'number' },
          spare: { type: 'number' },
          result: {
            type: 'number',
            controls: { derived: '../input === 0 ? (() => { throw new Error("held formula"); })() : ../input * 2' },
          },
        } } },
      },
};

/** Scalar register failure, recovery and actual expression work in a reachable record. */
export const borrowedFormulaReplays: Readonly<Record<'retry' | 'control', ReplayScene>> = {
  retry: {
    recordOperationErrors: true,
    schema,
    value: { outside: 0, rows: [{ input: 0, spare: 0 }, { input: 1, spare: 0 }, { input: 2, spare: 0 }] },
    operations: [
      { kind: 'write', path: '/rows/1/spare', value: 1 },
      { kind: 'write', path: '/outside', value: 1 },
      { kind: 'write', path: '/rows/0/input', value: 2 },
      { kind: 'write', path: '/rows/2/spare', value: 2 },
      { kind: 'write', path: '/rows/0/input', value: 0 },
      { kind: 'write', path: '/outside', value: 2 },
      { kind: 'write', path: '/rows/0/input', value: 3 },
    ],
  },
  control: {
    schema,
    observeFormulaCalls: true,
    value: { outside: 0, rows: [{ input: 1 }, { input: 2 }, { input: 3 }] },
    operations: [
      { kind: 'write', path: '/rows/1/input', value: 4 },
      { kind: 'write', path: '/outside', value: 1 },
    ],
  },
};
