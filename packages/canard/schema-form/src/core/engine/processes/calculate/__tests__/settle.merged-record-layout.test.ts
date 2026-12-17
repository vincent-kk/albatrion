import { expect, it } from 'vitest';

import { createTestTree } from '../../../__tests__/fixtures/createTestTree';
import { writeSettlementFixture } from '../../../__tests__/fixtures/writeSettlementFixture';
import { step } from '../../../__tests__/step-reference/step';
import { FieldNodeWriteKind, WriteOption } from '../../../foundations/types/value';
import { settleFieldNodeItems, settleFieldNodeMount } from '../processes/translate';

it('keeps the named record and applies a push to its selected array layout', () => {
  const schema = {
    type: 'object',
    properties: { a: { type: 'boolean' }, b: { type: 'boolean' } },
    allOf: [
      {
        controls: { active: './a' },
        properties: {
          shared: {
            type: ['object', 'array'],
            properties: { x: { type: 'number' } },
          },
        },
      },
      {
        controls: { active: './b' },
        properties: {
          shared: { type: ['array', 'string'], items: { type: 'number' } },
        },
      },
    ],
  };
  const value = { a: true, b: false, shared: [1] };
  const { root } = createTestTree(schema);
  settleFieldNodeMount(root, value, WriteOption.Overwrite);
  const held = root.__childrenByName__!.shared;
  let reference = step(schema, undefined, { kind: 'load', value });
  expect(root.__outputValue__).toEqual(reference.readings.get('')?.output);

  writeSettlementFixture(
    root.__childrenByName__!.b,
    true,
    FieldNodeWriteKind.CallerReplace,
    WriteOption.Overwrite,
  );
  reference = step(schema, reference.state, { path: '/b', value: true });
  expect(root.__childrenByName__!.shared).toBe(held);
  expect(root.__outputValue__).toEqual(reference.readings.get('')?.output);

  expect(settleFieldNodeItems(held, { kind: 'push', value: 2 })).toBe(2);
  reference = step(schema, reference.state, {
    kind: 'push',
    path: '/shared',
    value: 2,
  });
  expect(root.__outputValue__).toEqual(reference.readings.get('')?.output);
  expect(root.__childrenByName__!.shared).toBe(held);
  expect(held.__outputValue__).toEqual([1, 2]);
});
