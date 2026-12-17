import { describe, it } from 'vitest';

import { assertBoundaryScene } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/assertBoundaryScene';

import { lateWriterEntries } from '../../../__tests__/fixtures/requirements/lateWriters';

describe('settlement requirements: late writers and cycles through effects', () => {
  it.each(lateWriterEntries)('$line', ({ scene }) =>
    assertBoundaryScene(scene),
  );
});
