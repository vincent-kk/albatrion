import { expect, it, vi } from 'vitest';

import { startSceneRun } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/utils/startSceneRun';

it('passes an absent output to a virtual handler at attachment and does not refire on member or group writes', () => {
  const receive = vi.fn((_value: unknown) => undefined);
  const { root } = startSceneRun(
    {
      schema: {
        type: 'object',
        properties: { a: { type: 'number' }, b: { type: 'number' } },
        options: {
          virtual: {
            pair: { fields: ['a', 'b'], controls: { injectTo: receive } },
          },
        },
      },
    },
    { a: 1, b: 3 },
  );
  const member = root.find('/b');
  const pair = root.find('/pair');
  if (!member || !pair) throw new Error('Expected the member and virtual node');

  const observe = () => ({
    inputs: receive.mock.calls.map(([value]) => value),
    tuple: pair.value,
    output: root.outputValue,
  });
  const attached = observe();
  member.setValue(2);
  const memberWritten = observe();
  pair.setValue([4, 5]);
  const groupWritten = observe();

  expect({ attached, memberWritten, groupWritten }).toEqual({
    attached: { inputs: [undefined], tuple: [1, 3], output: { a: 1, b: 3 } },
    memberWritten: {
      inputs: [undefined],
      tuple: [1, 2],
      output: { a: 1, b: 2 },
    },
    groupWritten: {
      inputs: [undefined],
      tuple: [4, 5],
      output: { a: 4, b: 5 },
    },
  });
});
