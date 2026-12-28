import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';

import type { AuthoredSchema } from '../../../../../../foundations/types/jsonSchema';
import type { ContributionInput } from '../../../../structures/contract/types/graphInput';
import { orderHandlerNames } from '../../../prepare/utils/buildGraphInput/orderHandlerNames';

it.each([
  ['a fragment that names it first applies', 1, ['f', 'e']],
  ['that fragment does not apply', 0, ['e', 'f']],
])('asks the handler of a field by its first place where %s', (_title, on, order) => {
  const calls: unknown[] = [];
  const number = { type: 'number' };
  const handled = {
    ...number,
    controls: { inject: (value: unknown) => void calls.push(value === 1 ? 'e' : 'f') },
  };
  nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      $defs: { target: { type: 'object', properties: { y: number, e: handled } } },
      properties: {
        on: number,
        o: {
          allOf: [
            { controls: { active: '/on === 1' }, properties: { f: number } },
            { $ref: '#/$defs/target', properties: { w: number, f: handled } },
          ],
        },
      },
    } as AuthoredSchema,
    defaultValue: { on, o: { e: 1, f: 2 } },
  });
  expect(calls).toEqual(order);
});

it('numbers nothing for an object that one declaration describes', () => {
  const declaration = { id: 1, order: [], schema: { properties: { b: {}, a: {} } } };
  const only = { host: { climbSteps: 0 }, authored: { declaration } };
  expect(
    orderHandlerNames([only as unknown as ContributionInput]),
  ).toBeUndefined();
});
