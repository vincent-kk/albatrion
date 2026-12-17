import { afterEach, describe, expect, it, vi } from 'vitest';

import { dispatchPush } from '@/schema-form/core/engine/processes/dispatch';

import { compareArrayAppend } from './fixtures/compareArrayAppend';

afterEach(() => vi.restoreAllMocks());

// filid:contract settle-array-append
describe('static push through the append path matches the general path', () => {

  it.each([1000, 8000])(
    'repeats pushes on a %i-item array with the same history',
    (count) => {
      const { candidate } = compareArrayAppend(
        { type: 'array', items: { type: 'number' } },
        Array.from({ length: count }, (_, index) => index),
        [
          { apply: (root) => dispatchPush(root, count), append: true },
          { apply: (root) => dispatchPush(root, count + 1), append: true },
        ],
      );
      expect(candidate.__value__).toHaveLength(count + 2);
    },
  );
});
