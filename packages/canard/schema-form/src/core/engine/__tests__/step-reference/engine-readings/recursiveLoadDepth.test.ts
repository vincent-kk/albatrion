import { expect, it } from 'vitest';

import { startSceneRun } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/utils/startSceneRun';
import { FormErrorCode } from '@/schema-form/errors';
import type { JSONSchema } from '@/schema-form/types';

const schema = {
  $defs: {
    item: {
      type: 'object',
      properties: {
        value: { type: 'string' },
        children: { type: 'array', items: { $ref: '#/$defs/item' } },
      },
    },
  },
  $ref: '#/$defs/item',
} satisfies JSONSchema;

it.each([300, 1000, 5000])(
  'reports the engine limit at input depth %i',
  (depth) => {
    type Item = { value: string; children?: Item[] };
    let value: Item = { value: 'leaf' };
    for (let index = 0; index < depth; index++)
      value = { value: 'parent', children: [value] };

    const start = performance.now();
    const { root, reports, thrownErrors } = startSceneRun({ schema }, value);
    const elapsed = performance.now() - start;
    let deepest = 0;
    root.visitSubtree((node) => {
      deepest = Math.max(deepest, node.depth);
    });
    console.info('RECURSIVE_LOAD_DEPTH', {
      depth,
      elapsedMs: Math.round(elapsed),
      deepest,
      thrown: thrownErrors,
      reports: reports.map(({ code, origin }) => [code, origin]),
    });
    expect(deepest).toBe(256);
    expect(thrownErrors).toEqual([
      `load ${FormErrorCode.RecursiveShapeDiverged}`,
    ]);
    expect(reports).toHaveLength(1);
    expect(reports[0]).toMatchObject({
      code: FormErrorCode.RecursiveShapeDiverged,
      origin: 'load',
    });
  },
  120_000,
);
