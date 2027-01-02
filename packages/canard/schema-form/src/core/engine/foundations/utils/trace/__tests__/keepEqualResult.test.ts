import { describe, expect, it, vi } from 'vitest';

import { keepEqualResult } from '../keepEqualResult';

describe('keepEqualResult', () => {
  it('returns the kept object when the recomputed result equals it', () => {
    const kept = [1];
    expect(keepEqualResult(kept, [1], () => true)).toBe(kept);
  });

  it('returns the recomputed result when it differs', () => {
    const computed = [2];
    expect(keepEqualResult([1], computed, () => false)).toBe(computed);
  });

  it('returns the recomputed result without comparing when nothing is kept', () => {
    const equal = vi.fn(() => true);
    const computed = [1];
    expect(keepEqualResult(undefined, computed, equal)).toBe(computed);
    expect(equal).not.toHaveBeenCalled();
  });
});
