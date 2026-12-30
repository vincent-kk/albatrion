import { expect, it, vi } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import type { AuthoredSchema } from '@/schema-form/core/engine/foundations/types/jsonSchema';

const compared = vi.hoisted(() => ({ settings: 0 }));
vi.mock('../utils/merge/utils/applyChangedKeys', async (load) => {
  const { applyChangedKeys } = await load<typeof import('../utils/merge/utils/applyChangedKeys')>();
  return {
    applyChangedKeys: (...given: Parameters<typeof applyChangedKeys>) => {
      compared.settings++;
      return applyChangedKeys(...given);
    },
  };
});

const D = { $ref: '#/$defs/D' };

/** Open so many fields that the same pieces declare. */
const open = (fields: number, pieces: readonly object[]) => {
  compared.settings = 0;
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: Object.fromEntries(
        Array.from({ length: fields }, (_, at) => [`f${at}`, { allOf: pieces }]),
      ),
      $defs: { D: { type: 'number', title: 'D' } },
    } as unknown as AuthoredSchema,
  });
  return { title: (root.find('/f0')!.jsonSchema as { title?: string }).title, settings: compared.settings };
};

it('compares the settings of a field where they replace each other in another order than the written one', () => {
  for (const fields of [4, 16, 64]) {
    // One comparison for each field finds which of the last written settings stay (`applyLastWritten`).
    expect(open(fields, [D, D])).toEqual({ title: 'D', settings: fields });
    expect(open(fields, [D, { title: 'M' }, D])).toEqual({ title: 'D', settings: 4 * fields });
  }
});
