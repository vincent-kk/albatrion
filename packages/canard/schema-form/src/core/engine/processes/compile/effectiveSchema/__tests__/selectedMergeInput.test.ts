import { expect, it } from 'vitest';

import { createEffectiveFieldNode } from '../../__tests__/fixtures/createEffectiveFieldNode';
import { mergeEffectiveSchema } from '../utils/merge/mergeEffectiveSchema';

it('separates merge results with the same declaration identity and different type contributions', () => {
  const node = createEffectiveFieldNode(
    [{ type: 'string' }],
    { kind: 'union', schemaType: ['number', 'string'] },
    [{ ownTypes: ['string'] }],
  );
  const declaration = node.declarations[0];
  const typed = mergeEffectiveSchema(node, [], {}, undefined, [declaration]);
  const settingsOnly = { ...declaration, ownTypes: undefined };
  const untyped = mergeEffectiveSchema(node, [], {}, undefined, [settingsOnly]);
  expect(typed.schema).toMatchObject({ type: ['string'] });
  expect(untyped.schema).toMatchObject({ type: ['number', 'string'] });
  expect(untyped.schema).not.toBe(typed.schema);
  expect(mergeEffectiveSchema(node, [], {}, undefined, [settingsOnly])).toBe(
    untyped,
  );
});
