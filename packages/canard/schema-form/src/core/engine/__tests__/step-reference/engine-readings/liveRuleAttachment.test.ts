import { expect, it } from 'vitest';

import { makeFieldNodeTree } from '@/schema-form/core/__tests__/makeFieldNodeTree';

import { liveRuleSchema } from '../liveRuleSchema';

it('waits for the next source edge when a condition attaches rules to live fields', () => {
  const { root } = makeFieldNodeTree(liveRuleSchema);
  root.setValue({ flag: false, source: 'A', target: 'manual' });
  root.find('/flag')?.setValue(true);
  expect(root.outputValue).toEqual({
    flag: true,
    source: 'A',
    target: 'manual',
  });
  root.find('/source')?.setValue('B');
  expect(root.outputValue).toEqual({
    flag: true,
    source: 'B',
    target: 'B',
    receipt: 'B',
  });
});
