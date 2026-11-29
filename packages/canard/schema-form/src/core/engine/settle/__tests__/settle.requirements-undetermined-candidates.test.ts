import { describe, it } from 'vitest';

import { assertBoundaryScene } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/assertBoundaryScene';

import { undeterminedCandidateEntries } from './fixtures/requirements/undeterminedCandidates';

describe('settlement requirements: undetermined candidates', () => {
  it.each(undeterminedCandidateEntries)('$line', ({ scene }) =>
    assertBoundaryScene(scene),
  );
});
