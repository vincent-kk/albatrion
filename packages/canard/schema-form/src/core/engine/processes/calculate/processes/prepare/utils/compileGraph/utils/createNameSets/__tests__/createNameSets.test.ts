import { afterEach, expect, it, vi } from 'vitest';

import { listLeast } from '../../bindTemplateRoot/bindPlaceAnswers/joinLists/listLeast';
import { createNameSets } from '../../createNameSets';

afterEach(() => {
  vi.restoreAllMocks();
});

const isWithin = (one: readonly string[], other: readonly string[]) =>
  one.every((name) => other.includes(name));

/** Draws the same lists of up to five names at every run. */
const createDraw = () => {
  let state = 11;
  const draw = (size: number) =>
    (state = (state * 48271) % 2147483647) % size;
  const drawList = () => {
    const names = [...'abcdef'].sort(() => draw(3) - 1);
    return names.slice(0, draw(6));
  };
  return { drawList, drawLists: () => Array.from({ length: 1 + draw(8) }, drawList) };
};

it('finds a set inside a list as the comparison with every set does', () => {
  const { drawList, drawLists } = createDraw();
  const answers = { true: 0, false: 0 };
  for (let round = 0; round < 3000; round++) {
    const lists = drawLists();
    const sets = createNameSets(lists);
    lists.forEach(sets.add);
    const asked = drawList();
    const expected = lists.some((list) => isWithin(list, asked));
    answers[`${expected}`]++;
    expect(sets.hasWithin(asked), JSON.stringify([lists, asked])).toBe(expected);
  }
  expect(Math.min(answers.true, answers.false)).toBeGreaterThan(500);
});

it('has no set at first, and an empty one inside every list', () => {
  const sets = createNameSets([['a'], []]);
  expect(sets.hasWithin(['a'])).toBe(false);
  sets.add([]);
  expect(sets.hasWithin([])).toBe(true);
  expect(sets.hasWithin(['b'])).toBe(true);
});

it('keeps the lists that need no more than another one, in their order', () => {
  expect(listLeast([['a', 'b'], ['b'], ['c', 'a'], ['a', 'c'], ['b', 'c']])).toEqual([1, 2]);
  const { drawLists } = createDraw();
  for (let round = 0; round < 3000; round++) {
    const lists = drawLists();
    const expected = lists.flatMap((list, index) =>
      lists.some(
        (other, at) =>
          at !== index &&
          isWithin(other, list) &&
          (other.length < list.length || at < index),
      )
        ? []
        : [index],
    );
    expect(listLeast(lists), JSON.stringify(lists)).toEqual(expected);
  }
});

it('follows few steps for each list, where every level of conditions has two sides', () => {
  const countSteps = (levels: number) => {
    const lists = Array.from({ length: 2 ** levels }, (_, way) =>
      Array.from({ length: levels }, (_, at) => `${at}/${(way >> at) & 1}`),
    );
    const read = vi.spyOn(Map.prototype, 'get');
    expect(listLeast(lists)).toHaveLength(lists.length);
    const steps = read.mock.calls.length / lists.length;
    read.mockRestore();
    return steps;
  };
  const [few, many] = [countSteps(5), countSteps(10)];
  // At each step of its path a list looks for the names that it has left.
  expect(many).toBeLessThan(10 * 10);
  expect(many / few).toBeLessThan(5);
});
