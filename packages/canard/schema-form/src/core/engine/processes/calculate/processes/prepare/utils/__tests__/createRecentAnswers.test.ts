import { expect, it, vi } from 'vitest';

import { RECENT_LIMIT } from '../../../../../../foundations/constants/recentLimit';
import { createRecentAnswers } from '../compileGraph/utils/bindAbsentRows/createRecentAnswers';

it('finds an answer by the objects it is made of and by their places', () => {
  const find = createRecentAnswers<object>();
  const [left, right] = [{}, {}];
  const both = find([left, right], () => ({}));
  expect(find([left, right], () => ({}))).toBe(both);
  for (const parts of [[right, left], [left], [left, undefined], [undefined, left], []])
    expect(find(parts, () => ({}))).not.toBe(both);
  // Equal in content is not the same.
  expect(find([{}, right], () => ({}))).not.toBe(both);
});

it('keeps the latest answers alone, however many there were', () => {
  const find = createRecentAnswers<{ state: number }>();
  const states = Array.from({ length: 2 * RECENT_LIMIT + 1 }, () => ({}));
  const create = vi.fn((state: number) => ({ state }));
  const ask = (state: number) => find([states[state]], () => create(state));
  const first = ask(0);
  const second = ask(1);
  for (let state = 2; state < states.length; state++) {
    ask(state);
    // Asked again and again, it stays among the latest.
    expect(ask(0)).toBe(first);
    if (state < RECENT_LIMIT) expect(ask(1)).toBe(second);
  }
  expect(create).toHaveBeenCalledTimes(states.length);
  expect(ask(2)).toEqual({ state: 2 });
  expect(create).toHaveBeenCalledTimes(states.length + 1);
});
