import { expect, it, vi } from 'vitest';

import { ANSWERS_LIMIT } from '../../../../../../foundations/constants/answersLimit';
import { createKeptAnswers } from '../compileGraph/utils/bindAbsentRows/createKeptAnswers';

it('finds an answer by the objects it is made of and by their places', () => {
  const find = createKeptAnswers<object>({ count: 0 });
  const [left, right] = [{}, {}];
  const both = find([left, right], () => ({}));
  expect(find([left, right], () => ({}))).toBe(both);
  for (const parts of [[right, left], [left], [left, undefined], [undefined, left], []])
    expect(find(parts, () => ({}))).not.toBe(both);
  // Equal in content is not the same.
  expect(find([{}, right], () => ({}))).not.toBe(both);
});

it('keeps every answer of an input, and forgets between inputs what none of the last ones used', () => {
  const inputs = { count: 0 };
  const find = createKeptAnswers<{ state: number }>(inputs);
  const states = Array.from({ length: 3 * ANSWERS_LIMIT }, () => ({}));
  const create = vi.fn((state: number) => ({ state }));
  const ask = (state: number) => find([states[state]], () => create(state));
  const all = states.map((_, state) => ask(state));
  states.forEach((_, state) => expect(ask(state)).toBe(all[state]));
  expect(create).toHaveBeenCalledTimes(states.length);
  // Each input asks for the first one, and the last input brings one that was never asked for.
  for (; inputs.count < 4; inputs.count++) expect(ask(0)).toBe(all[0]);
  find([{}], () => ({ state: -1 }));
  expect(ask(0)).toBe(all[0]);
  expect(ask(1)).toEqual({ state: 1 });
  expect(create).toHaveBeenCalledTimes(states.length + 1);
});
