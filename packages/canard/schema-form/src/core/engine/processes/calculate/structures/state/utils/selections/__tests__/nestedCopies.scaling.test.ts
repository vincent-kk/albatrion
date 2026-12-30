import { expect, it, vi } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import type { AuthoredSchema } from '@/schema-form/core/engine/foundations/types/jsonSchema';

const compared = vi.hoisted(() => ({ numbers: 0 }));
vi.mock('../../../../../../../foundations/utils/compute/compareNumberLists', async (load) => {
  const actual = await load<typeof import('../../../../../../../foundations/utils/compute/compareNumberLists')>();
  return {
    ...actual,
    compareNumberLists: (...given: Parameters<typeof actual.compareNumberLists>) => {
      compared.numbers += Math.min(given[0].length, given[1].length);
      return actual.compareNumberLists(...given);
    },
  };
});

const number = { type: 'number' };
const refer = (name: string) => ({ $ref: `#/$defs/${name}` });
const when = (active: string, piece: object) => ({ ...piece, controls: { active } });

/**
 * Turn a condition in a form whose field takes one definition by two branches, so that nodes of two kinds hold it. The definition
 * wraps its two pieces in layers of one member each, and each layer lies in both nodes.
 * @param layers - How many layers it has.
 * @returns How many numbers of ranks are compared for the input.
 */
function countCompared(layers: number): number {
  let W: object = { allOf: [when('/z === 1', refer('P')), when('/a === 1', refer('X'))] };
  for (let layer = 0; layer < layers; layer++) W = { allOf: [W] };
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: { a: number, z: number },
      oneOf: [{ properties: { p: { allOf: [refer('X'), refer('W')] } } }, { properties: { p: refer('W') } }],
      $defs: { X: { type: 'null' }, P: { properties: {} }, W },
    } as unknown as AuthoredSchema,
    defaultValue: { a: 0, z: 0, p: null } as never,
  });
  compared.numbers = 0;
  root.find('/a')!.setValue(1 as never);
  expect(root.find('/p')!.type).toBe('null');
  return compared.numbers;
}

it('compares no more numbers than the layers and their ranks are long when nodes of two kinds hold a definition', () => {
  const [few, more, many] = [32, 64, 128].map(countCompared);
  expect(few).toBeGreaterThan(0);
  // A layer has a rank as long as its depth, so twice the layers have four times the numbers.
  expect(more / few).toBeLessThan(4.2);
  expect(many / more).toBeLessThan(4.2);
});
