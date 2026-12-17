import { describe, it } from 'vitest';

import { assertBoundaryScene } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/assertBoundaryScene';

import { intermediateEffectEntries } from '../../../__tests__/fixtures/requirements/intermediateEffects';

describe('settlement requirements: effects on states that do not last', () => {
  it.each(intermediateEffectEntries)('$line', ({ scene }) =>
    assertBoundaryScene(scene),
  );
});
