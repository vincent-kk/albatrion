import { describe, it } from 'vitest';

import { assertBoundaryScene } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/assertBoundaryScene';

import { rankAcrossWaveEntries } from '../../../__tests__/fixtures/requirements/rankAcrossWaves';

describe('settlement requirements: kind rank across rounds', () => {
  it.each(rankAcrossWaveEntries)('$line', ({ scene }) =>
    assertBoundaryScene(scene),
  );
});
