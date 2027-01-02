import { expect, it } from 'vitest';

import { makeFieldNodeTree } from '@/schema-form/core/__tests__/makeFieldNodeTree';

import { liveRuleSchema } from '../liveRuleSchema';

it('runs the rules as a condition attaches them to live fields', () => {
  const { root } = makeFieldNodeTree(liveRuleSchema);
  root.setValue({ flag: false, source: 'A', target: 'manual' });
  root.find('/flag')?.setValue(true);
  expect(root.outputValue).toEqual({
    flag: true,
    source: 'A',
    target: 'A',
    receipt: 'A',
  });
  root.find('/source')?.setValue('B');
  expect(root.outputValue).toEqual({
    flag: true,
    source: 'B',
    target: 'B',
    receipt: 'B',
  });
});
