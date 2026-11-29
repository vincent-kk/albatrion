import { describe, it } from 'vitest';

import { assertBoundaryScene } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/assertBoundaryScene';

import { eventRuleChainEntries } from './fixtures/requirements/eventRuleChains';

describe('settlement requirements: chains through event rules', () => {
  it.each(eventRuleChainEntries)('$line', ({ scene }) =>
    assertBoundaryScene(scene),
  );
});
