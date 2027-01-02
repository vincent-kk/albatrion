import { describe, it } from 'vitest';

import { assertBoundaryScene } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/assertBoundaryScene';

import { defaultChoiceEntries } from '../../../__tests__/fixtures/requirements/defaultChoices';

describe('settlement requirements: which default', () => {
  it.each(defaultChoiceEntries)('$line', ({ scene }) =>
    assertBoundaryScene(scene),
  );
});
