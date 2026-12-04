import { expect, it } from 'vitest';

import { ReaderBuckets } from '../ReaderBuckets';

it('preserves zero and shared readers while withdrawing recycled identities', () => {
  const buckets = new ReaderBuckets();
  buckets.withdraw('/field', 0);
  buckets.append('/field', 0);
  buckets.withdraw('/field', 1);
  expect(buckets.get('/field')).toEqual([0]);
  buckets.append('/field', 1);
  buckets.append('/field', 0);
  expect([...buckets.values()]).toEqual([[0, 1, 0]]);
  buckets.withdraw('/field', 0);
  expect(buckets.get('/field')).toEqual([1]);
  buckets.withdraw('/field', 1);
  expect(buckets.has('/field')).toBe(false);
  expect(buckets.size).toBe(0);
});
