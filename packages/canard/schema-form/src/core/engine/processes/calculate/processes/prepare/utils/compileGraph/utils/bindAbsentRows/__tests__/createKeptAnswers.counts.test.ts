import { expect, it, vi } from 'vitest';

import { createKeptAnswers } from '../createKeptAnswers';

const made = vi.hoisted(() => ({ tables: 0, comparisons: 0 }));
vi.mock('@/schema-form/core/engine/foundations/utils/cache/createInputMemo', async (load) => {
  const actual = await load<typeof import('@/schema-form/core/engine/foundations/utils/cache/createInputMemo')>();
  return {
    ...actual,
    createInputMemo: (...given: Parameters<typeof actual.createInputMemo>) => {
      made.tables++;
      return actual.createInputMemo(...given);
    },
  };
});

vi.mock('@/schema-form/core/engine/foundations/utils/compute/sameList', async (load) => {
  const actual = await load<typeof import('@/schema-form/core/engine/foundations/utils/compute/sameList')>();
  return {
    ...actual,
    sameList: (...given: Parameters<typeof actual.sameList>) => {
      made.comparisons++;
      return actual.sameList(...given);
    },
  };
});

it('makes a table with the fourth answer and gives each answer as one object before and after', () => {
  for (const count of [1, 2, 3, 4, 8, 300]) {
    made.tables = 0;
    const find = createKeptAnswers<object>({ count: 1 });
    const inner = {};
    const parts = Array.from({ length: count }, () => [{}, undefined, inner]);
    const answers = parts.map((each) => find(each, () => ({})));
    expect(new Set(answers).size).toBe(count);
    expect(made.tables).toBe(count > 3 ? 1 : 0);
    parts.forEach(([own, , last], at) => {
      expect(find([own, undefined, last], () => ({}))).toBe(answers[at]);
    });
  }
});

it('tells answers apart by the place of a part and by a part that is absent', () => {
  const find = createKeptAnswers<object>({ count: 1 });
  const [one, other] = [{}, {}];
  const lists = [[one, other], [other, one], [one, undefined], [undefined, one], [undefined, undefined]];
  const answers = lists.map((parts) => find(parts, () => ({})));
  expect(new Set(answers).size).toBe(lists.length);
  lists.forEach((parts, at) => expect(find(parts.slice(), () => ({}))).toBe(answers[at]));
});

it('compares the newest answer first', () => {
  const find = createKeptAnswers<object>({ count: 1 });
  for (let count = 1; count <= 3; count++) {
    const parts = [{}, undefined];
    const answer = find(parts, () => ({}));
    made.comparisons = 0;
    for (let again = 0; again < 100; again++) expect(find(parts, () => ({}))).toBe(answer);
    expect(made.comparisons).toBe(100);
  }
});

it('makes the same comparisons for the same input, whatever was asked before it', () => {
  const inputs = { count: 1 };
  const find = createKeptAnswers<object>(inputs);
  const lists = Array.from({ length: 3 }, () => [{}, undefined]);
  for (const parts of lists) find(parts, () => ({}));
  const countInput = () => {
    inputs.count++;
    made.comparisons = 0;
    for (const at of [1, 1, 2]) find(lists[at], () => ({}));
    return made.comparisons;
  };
  const counts = [0, 1, 2].map((before) => {
    find(lists[before], () => ({}));
    return countInput();
  });
  expect(new Set(counts).size).toBe(1);
});
