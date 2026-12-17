import { describe, it } from 'vitest';

import { assertBoundaryScene } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/assertBoundaryScene';

import { rewrittenDerivedTargetEntries } from '../../../__tests__/fixtures/requirements/rewrittenDerivedTargets';

describe('settlement requirements: derived targets rewritten by another rule', () => {
  it.each(rewrittenDerivedTargetEntries)('$line', ({ scene }) =>
    assertBoundaryScene(scene),
  );
});
