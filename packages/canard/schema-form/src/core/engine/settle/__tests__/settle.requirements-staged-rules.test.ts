import { describe, it } from 'vitest';

import { assertBoundaryScene } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/assertBoundaryScene';

import { stagedRuleEntries } from './fixtures/requirements/stagedRules';

describe('settlement requirements: rules ordered by stage', () => {
  it.each(stagedRuleEntries)('$line', ({ scene }) =>
    assertBoundaryScene(scene),
  );
});
