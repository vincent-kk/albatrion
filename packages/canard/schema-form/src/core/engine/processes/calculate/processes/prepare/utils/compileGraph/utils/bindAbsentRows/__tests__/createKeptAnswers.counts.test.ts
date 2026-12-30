import { expect, it, vi } from 'vitest';

import { createKeptAnswers } from '../createKeptAnswers';

const made = vi.hoisted(() => ({ tables: 0 }));
vi.mock('@/schema-form/core/engine/foundations/utils/cache/inputMemo', async (load) => {
  const actual = await load<typeof import('@/schema-form/core/engine/foundations/utils/cache/inputMemo')>();
  return {
    ...actual,
    createInputMemo: (...given: Parameters<typeof actual.createInputMemo>) => {
      made.tables++;
      return actual.createInputMemo(...given);
    },
  };
});

it('makes a table with the third answer and gives each answer as one object before and after', () => {
  for (const count of [1, 2, 3, 8, 300]) {
    made.tables = 0;
    const find = createKeptAnswers<object>({ count: 1 });
    const inner = {};
    const parts = Array.from({ length: count }, () => [{}, undefined, inner]);
    const answers = parts.map((each) => find(each, () => ({})));
    expect(new Set(answers).size).toBe(count);
    expect(made.tables).toBe(count > 2 ? 1 : 0);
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
