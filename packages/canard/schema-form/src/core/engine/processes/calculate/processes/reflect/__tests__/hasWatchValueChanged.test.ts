import { describe, expect, it } from 'vitest';

import { hasWatchValueChanged } from '../utils/delivery/queuePublishedChanges/hasWatchValueChanged';

describe('SETTLE-043 watched values are compared by identity', () => {
  it('delivers an object rebuilt with equal content', () => {
    expect(hasWatchValueChanged([{ a: 1 }], [{ a: 1 }])).toBe(true);
  });

  it('delivers nothing while NaN stays NaN', () => {
    expect(hasWatchValueChanged([NaN], [NaN])).toBe(false);
  });
});
