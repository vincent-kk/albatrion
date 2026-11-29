import { describe, it } from 'vitest';

import { assertBoundaryScene } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/assertBoundaryScene';

import { defaultChoiceEntries } from './fixtures/requirements/defaultChoices';

describe('settlement requirements: which default', () => {
  it.each(defaultChoiceEntries)('$line', ({ scene }) =>
    assertBoundaryScene(scene),
  );
});
