import { expect, it } from 'vitest';

import { createInputMemo } from '../createInputMemo';
import { keepMemo } from '../keepMemo';
import { readMemo } from '../readMemo';

it('keeps all that an input used for the two after it, however much it is', () => {
  const inputs = { count: 0 };
  const memo = createInputMemo<number>(4, inputs);
  const use = (from: number) => {
    inputs.count++;
    let found = 0;
    for (let key = from; key < from + 100; key++)
      if (readMemo(memo, String(key)) === undefined) keepMemo(memo, String(key), key);
      else found++;
    return found;
  };
  expect([use(0), use(100), use(0), use(100)]).toEqual([0, 0, 100, 100]);
  expect([use(200), use(300), use(0)]).toEqual([0, 0, 0]);
});

it('forgets what the last inputs did not use, once there is more than the limit', () => {
  const inputs = { count: 0 };
  const memo = createInputMemo<number>(4, inputs);
  keepMemo(memo, 'used by every other input', -1);
  for (let key = 0; key < 1_000; key++) {
    inputs.count++;
    expect(readMemo(memo, 'used by every other input')).toBe(-1);
    inputs.count++;
    keepMemo(memo, String(key), key);
    expect(memo.entries.size).toBeLessThanOrEqual(5);
  }
});
