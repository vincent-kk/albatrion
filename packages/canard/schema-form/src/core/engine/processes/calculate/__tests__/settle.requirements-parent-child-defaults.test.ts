import { describe, it } from 'vitest';

import { assertBoundaryScene } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/assertBoundaryScene';

import { parentChildDefaultEntries } from '../../../__tests__/fixtures/requirements/parentChildDefaults';

describe('settlement requirements: defaults of parents and children', () => {
  it.each(parentChildDefaultEntries)('$line', ({ scene }) =>
    assertBoundaryScene(scene),
  );
});
