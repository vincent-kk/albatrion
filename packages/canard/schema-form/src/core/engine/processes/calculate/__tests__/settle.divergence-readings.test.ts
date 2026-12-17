import { describe, expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';

import type { AuthoredSchema } from '../../../foundations/types/jsonSchema';
import { ValidationMode } from '../../../foundations/types/state';
import { runOnStepReference } from './fixtures/runOnStepReference';

/**
 * Mount a public tree from a schema and an initial value while the reference follows every settled operation.
 * @param schema - Authored record schema inside the reference's subset
 * @param defaultValue - Initial value of the form
 * @param history - Public writes and readings on the mounted root
 */
const followHistory = (
  schema: AuthoredSchema,
  defaultValue: unknown,
  history: (root: ReturnType<typeof nodeFromJSONSchema>) => void,
): void => {
  runOnStepReference(schema, () =>
    history(
      nodeFromJSONSchema({
        jsonSchema: schema,
        defaultValue,
        validationMode: ValidationMode.None,
      }),
    ),
  );
};

describe('divergence from the load baseline through public writes', () => {
  it('a flat first read after one edited field is divergent', () => {
    followHistory(
      {
        type: 'object',
        properties: {
          f0: { type: 'string' },
          f1: { type: 'string' },
          f2: { type: 'string' },
        },
      },
      { f0: 'v0', f1: 'v1', f2: 'v2' },
      (root) => {
        root.find('/f2')!.setValue('edited');
        expect(root.isDivergent).toBe(true);
      },
    );
  });

  it('an unchanged repeated read and a NaN field stay as they were read', () => {
    followHistory(
      {
        type: 'object',
        properties: { s: { type: 'string' }, n: { type: 'number' } },
      },
      { s: 'loaded', n: NaN },
      (root) => {
        expect(root.find('/n')!.isDivergent).toBe(false);
        root.find('/s')!.setValue('edited');
        expect(root.find('/s')!.isDivergent).toBe(true);
        expect(root.find('/n')!.isDivergent).toBe(false);
        expect(root.find('/s')!.isDivergent).toBe(true);
        expect(root.find('/n')!.isDivergent).toBe(false);
      },
    );
  });

  it('a nested edit and restore is not divergent', () => {
    const leaves = { k0: { type: 'string' }, k1: { type: 'string' } } as const;
    followHistory(
      {
        type: 'object',
        properties: {
          g0: { type: 'object', properties: leaves },
          g1: { type: 'object', properties: leaves },
        },
      },
      { g0: { k0: 'v', k1: 'v' }, g1: { k0: 'v', k1: 'v' } },
      (root) => {
        const leaf = root.find('/g1/k1')!;
        leaf.setValue('edited');
        leaf.setValue('v');
        expect(root.isDivergent).toBe(false);
      },
    );
  });

  it('a second sweep of branchless nodes reads the same divergence', () => {
    followHistory(
      {
        type: 'object',
        properties: {
          a: { type: 'string' },
          b: { type: 'object', properties: { c: { type: 'number' } } },
        },
      },
      { a: 'x', b: { c: 1 } },
      (root) => {
        root.find('/b/c')!.setValue(2);
        const nodes = [root, root.find('/a')!, root.find('/b')!, root.find('/b/c')!];
        const first = nodes.map((node) => node.isDivergent);
        expect(nodes.map((node) => node.isDivergent)).toEqual(first);
      },
    );
  });
});
