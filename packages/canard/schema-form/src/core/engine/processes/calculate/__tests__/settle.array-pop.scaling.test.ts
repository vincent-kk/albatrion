import { afterEach, describe, expect, it, vi } from 'vitest';

import { dispatchPop, dispatchRemove } from '@/schema-form/core/engine/processes/dispatch';

import { compareArrayPop } from './fixtures/compareArrayPop';

afterEach(() => vi.restoreAllMocks());

describe('static pop through the truncation path matches the general path', () => {

  it.each([1000, 8000])(
    'repeats pops on a %i-item array with the same history',
    (count) => {
      const { candidate } = compareArrayPop(
        { type: 'array', items: { type: 'number' } },
        Array.from({ length: count }, (_, index) => index),
        [
          { apply: (root) => dispatchPop(root), pop: true },
          { apply: (root) => dispatchRemove(root, count - 2), pop: true },
        ],
      );
      expect(candidate.__value__).toHaveLength(count - 2);
    },
  );
});
