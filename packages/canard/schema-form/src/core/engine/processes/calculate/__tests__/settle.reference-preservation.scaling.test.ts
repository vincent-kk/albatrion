import { afterEach, describe, expect, it, vi } from 'vitest';

import { createDispatchTree } from '../../../__tests__/fixtures/createDispatchTree';
import type { BlueprintSchema } from '../../../structures/blueprint';
import * as comparisons from '../../../foundations/utils/compute/sameValue';
import { dispatchMount, dispatchSetValue } from '../../dispatch';

afterEach(() => vi.restoreAllMocks());

// filid:contract settle-reference-preservation
describe('H2 reference preservation', () => {
  it.each([250, 1000, 4000])(
    'bounds steady comparison work and avoids whole-value keys beside %i static siblings',
    (count) => {
      // Shipping comparison and key-read counts exclude independent slot replay.
      const properties: Record<string, BlueprintSchema> = {
        kind: { type: 'string', default: 'a' },
      };
      for (let index = 0; index < count; index++)
        properties['pad_' + index] = { type: 'number', default: index };
      const { root } = createDispatchTree({
        type: 'object',
        properties,
        oneOf: ['a', 'b'].map((kind) => ({
          controls: { active: `./kind === '${kind}'` },
          properties: { payload: { type: 'string', default: kind } },
        })),
      });
      dispatchMount(root, {}, {
        deferValidation: true,
      });
      const leaf = root.__childrenByName__!['pad_' + (count - 1)];
      dispatchSetValue(leaf, -2);
      const compare = vi.spyOn(comparisons, 'sameValue');
      const keys = vi.spyOn(Object, 'keys');

      dispatchSetValue(leaf, -1);

      const calls = compare.mock.calls.length;
      const wholeKeys = keys.mock.calls.filter(
        ([value]) =>
          value !== null &&
          typeof value === 'object' &&
          Object.prototype.hasOwnProperty.call(value, 'pad_' + (count - 1)),
      ).length;
      keys.mockRestore();
      compare.mockRestore();
      console.info('H2_WORK', JSON.stringify({ count, calls, wholeKeys }));
      expect(Reflect.get(Object(root.__outputValue__), leaf.name)).toBe(-1);
      expect(calls).toBeLessThanOrEqual(3);
      // Module spies miss sameValue's local recursion; key enumeration exposes that work.
      // The spread that copies an output lists its names natively, so this does not count it.
      expect(wholeKeys).toBe(0);
    },
  );
});
