import assert from 'node:assert/strict';
import test from 'node:test';

import { protocol } from '../protocol.mjs';
import { nextSlotCount, slotOrder } from '../sampling.mjs';
import { controlPasses, summarize, summarizeRounds } from '../summarize.mjs';

test('ABBA and BAAB alternate while refused peers leave two slots', () => {
  assert.deepEqual(slotOrder(0, ['base', 'candidate']), [
    'base',
    'candidate',
    'candidate',
    'base',
  ]);
  assert.deepEqual(slotOrder(1, ['base', 'candidate']), [
    'candidate',
    'base',
    'base',
    'candidate',
  ]);
  assert.deepEqual(slotOrder(1, ['candidate']), ['candidate', 'candidate']);
  assert.equal(nextSlotCount(10, 4, 10), 28);
  assert.throws(() => nextSlotCount(10, 0, 10));
});

test('paired summaries divide round means before taking the median', () => {
  const round = (base, candidate, count, accepted = true) => ({
    accepted,
    slots: [
      { role: 'base', count, ms: base * count },
      { role: 'candidate', count, ms: candidate * count },
      { role: 'candidate', count, ms: candidate * count },
      { role: 'base', count, ms: base * count },
    ],
  });
  const result = summarizeRounds([
    round(1, 3, 1),
    round(10, 10, 3),
    round(2, 16, 2),
    round(1, 100, 2, false),
  ]);
  assert.deepEqual(result.ratio, { median: 3, q1: 2, q3: 5.5, min: 1, max: 8 });
  assert.notEqual(
    result.ratio.median,
    result.candidate.median / result.base.median,
  );
  assert.equal(summarize([9, 2, 4, 1]).q1, 1.75);
  assert.equal(controlPasses(summarize([0.97, 1, 1.06]), protocol.aa), true);
  assert.equal(controlPasses(summarize([0.6, 1, 1.4]), protocol.aa), false);
});
