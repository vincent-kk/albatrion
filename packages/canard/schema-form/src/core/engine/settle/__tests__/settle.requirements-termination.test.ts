import { describe, it } from 'vitest';

import { assertBoundaryScene } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/assertBoundaryScene';

import { terminationEntries } from '../../__tests__/fixtures/requirements/termination';

describe('settlement requirements: termination of cycles and endless creation', () => {
  it.each(terminationEntries)('$line', ({ scene }) =>
    assertBoundaryScene(scene),
  );
});
