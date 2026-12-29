import { expect, it } from 'vitest';

import { countListSteps } from '../../../../__tests__/fixtures/countListSteps';
import { blueprint } from '../../compile';

type AuthoredSchema = Parameters<typeof blueprint>[0];

const number = { type: 'number' };

it('finds the owners of the declarations of a field for a cost that follows their number', () => {
  // The field exists only below conditions, and each of them declares it by a reference of its own to one definition.
  const measure = (ways: number) => {
    const schema = {
      type: 'object',
      properties: { k: number },
      allOf: Array.from({ length: ways }, (_, at) => ({
        properties: { x: { $ref: '#/$defs/X' } },
        controls: { active: `./k === ${at}` },
      })),
      $defs: { X: number },
    } as AuthoredSchema;
    return countListSteps(() => {
      const { root } = blueprint(schema);
      root.materializeChildren?.();
      const x = root.childEntries.find(({ name }) => name === 'x');
      expect(x?.node.declarations).toHaveLength(ways + 1);
    });
  };
  const [few, many] = [100, 400].map(measure);
  expect(many / few).toBeLessThan(6);
});
