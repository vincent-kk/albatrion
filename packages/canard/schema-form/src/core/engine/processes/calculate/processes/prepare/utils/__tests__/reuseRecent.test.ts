import { expect, it, vi } from 'vitest';

import {
  RECENT_ANSWERS,
  reuseRecent,
} from '../compileGraph/utils/bindAbsentRows/reuseRecent';

it('keeps the latest answers alone, however many there were', () => {
  const recent: { state: number }[] = [];
  const create = vi.fn((state: number) => ({ state }));
  const ask = (state: number) =>
    reuseRecent(recent, (kept) => kept.state === state, () => create(state));
  const first = ask(0);
  for (let state = 1; state < 1_000; state++) {
    ask(state);
    // Asked again and again, it stays among the latest.
    expect(ask(0)).toBe(first);
    expect(recent.length).toBeLessThanOrEqual(RECENT_ANSWERS);
  }
  expect(create).toHaveBeenCalledTimes(1_000);
  expect(ask(1)).not.toBe(undefined);
  expect(create).toHaveBeenCalledTimes(1_001);
});
