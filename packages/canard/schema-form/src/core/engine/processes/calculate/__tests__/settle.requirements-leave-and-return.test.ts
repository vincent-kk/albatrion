import { describe, it } from 'vitest';

import { assertBoundaryScene } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/assertBoundaryScene';

import { leaveAndReturnEntries } from '../../../__tests__/fixtures/requirements/leaveAndReturn';

describe('settlement requirements: nodes that leave and come back in one settlement', () => {
  it.each(leaveAndReturnEntries)('$line', ({ scene }) =>
    assertBoundaryScene(scene),
  );
});
