import { afterEach, describe, expect, it, vi } from 'vitest';

import { observeDirtyPostOrderWrites } from './fixtures/observeDirtyPostOrderWrites';

afterEach(() => vi.restoreAllMocks());

// Characterization snapshots of the pre-change engine at 47ad92cf3.
// These three common eleven-step histories differ from the diagnosis's
// nested/derived/array eleven-write probe, which is checked separately.
describe('pre-change listener delivery characterization', () => {
  it.each(['flat-100', 'nested-d4', 'oneOf-10'] as const)(
    'preserves %s delivery order, payload kinds and final values',
    async (fixture) => {
      const record = await observeDirtyPostOrderWrites(fixture);
      await expect(JSON.stringify(record, null, 2) + '\n').toMatchFileSnapshot(
        `./fixtures/dirty-postorder-${fixture}.json`,
      );
    },
  );
});
