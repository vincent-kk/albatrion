import { describe, it } from 'vitest';

import { assertBoundaryScene } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/assertBoundaryScene';

import { sharedItemDeclarationEntries } from '../../../__tests__/fixtures/requirements/sharedItemDeclarations';

describe('settlement requirements: array items sharing a declaration', () => {
  it.each(sharedItemDeclarationEntries)('$line', ({ scene }) =>
    assertBoundaryScene(scene),
  );
});
