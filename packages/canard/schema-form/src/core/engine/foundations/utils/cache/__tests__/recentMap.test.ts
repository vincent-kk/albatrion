import { expect, it } from 'vitest';

import { createRecentMap, keepRecent, readRecent } from '../recentMap';

it('keeps the entries used last and never more than twice the limit', () => {
  const map = createRecentMap<number, string>(4);
  keepRecent(map, -1, 'used all the time');
  for (let key = 0; key < 1_000; key++) {
    keepRecent(map, key, String(key));
    expect(readRecent(map, -1)).toBe('used all the time');
    for (let back = 0; back < Math.min(key + 1, 3); back++)
      expect(readRecent(map, key - back)).toBe(String(key - back));
    expect(map.latest.size + (map.earlier?.size ?? 0)).toBeLessThanOrEqual(8);
  }
  expect(readRecent(map, 0)).toBeUndefined();
});
