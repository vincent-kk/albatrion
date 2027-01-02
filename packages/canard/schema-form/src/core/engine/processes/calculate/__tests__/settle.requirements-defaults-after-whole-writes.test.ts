import { describe, it } from 'vitest';

import { assertBoundaryScene } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/assertBoundaryScene';

import { defaultAfterWholeWriteEntries } from '../../../__tests__/fixtures/requirements/defaultsAfterWholeWrites';

describe('settlement requirements: a default given once after a whole write', () => {
  it.each(defaultAfterWholeWriteEntries)('$line', ({ scene }) =>
    assertBoundaryScene(scene),
  );
});
