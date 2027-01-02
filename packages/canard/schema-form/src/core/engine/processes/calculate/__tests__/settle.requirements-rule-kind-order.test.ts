import { describe, it } from 'vitest';

import { assertBoundaryScene } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/assertBoundaryScene';

import { ruleKindOrderEntries } from '../../../__tests__/fixtures/requirements/ruleKindOrder';

describe('settlement requirements: order among rules of different kinds', () => {
  it.each(ruleKindOrderEntries)('$line', ({ scene }) =>
    assertBoundaryScene(scene),
  );
});
