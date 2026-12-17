import { describe, it } from 'vitest';

import { assertBoundaryScene } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/assertBoundaryScene';

import { budgetErrorEntries } from '../../../__tests__/fixtures/requirements/budgetErrors';

describe('settlement requirements: budget error content', () => {
  it.each(budgetErrorEntries)('$line', ({ scene }) =>
    assertBoundaryScene(scene),
  );
});
