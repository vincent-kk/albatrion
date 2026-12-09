import { describe, it } from 'vitest';

import { assertBoundaryScene } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/assertBoundaryScene';

import { chainLengthEntries } from '../../__tests__/fixtures/requirements/chainLengths';

describe('settlement requirements: chain lengths', () => {
  it.each(chainLengthEntries)('$line', ({ scene }) =>
    assertBoundaryScene(scene),
  );
});
