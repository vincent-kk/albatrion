import { expect, it } from 'vitest';

import { settleEquations } from '../utils/graph/settleEquations';
import { LayoutShape } from '../utils/graph/settleLayout/relations/LayoutShape';
import { makeSolveInput } from './makeSolveInput';

it('compares ordered types even when the projected occurrence count agrees', () => {
  const { root } = settleEquations(
    makeSolveInput({ type: ['number', 'string'] }, 1),
    false,
  );
  const before = new LayoutShape();
  before.record(root);
  const same = new LayoutShape(before.frames);
  same.record(root);
  expect(same.isUnchanged).toBe(true);
  const reordered = new LayoutShape(before.frames);
  reordered.record({ ...root, types: ['string', 'number'] });
  expect(reordered.isUnchanged).toBe(false);
});
