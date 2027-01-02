import { expect, it } from 'vitest';

import { mountPublicTree } from './fixtures/mountPublicTree';

it.each([
  { name: 'enum', items: { enum: [12, 13] } },
  { name: 'const', items: { const: 12 } },
])('clears an untyped $name item through both write paths', ({ items }) => {
  const schema = { type: 'array', items };
  const direct = mountPublicTree(schema, [12, 13]);
  const whole = mountPublicTree(schema, [12, 13]);
  direct.at('/0').setValue(undefined);
  whole.root.setValue([undefined, 13]);

  for (const tree of [direct, whole]) {
    expect.soft(tree.at('/0').value).toBeUndefined();
    expect.soft(tree.root.runtime.misfitRecords).toEqual([]);
  }
});
