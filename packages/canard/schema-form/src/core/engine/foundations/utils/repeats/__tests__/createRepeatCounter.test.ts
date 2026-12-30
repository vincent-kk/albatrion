import { expect, it } from 'vitest';

import { REPEAT_LIMIT } from '../../../constants/repeatLimit';
import { createRepeatCounter } from '../createRepeatCounter';

const countTo = (count: number) => Array.from({ length: count }, (_, at) => at);

it('counts no combination that brings a declaration of its own', () => {
  const countRepeat = createRepeatCounter();
  for (const index of countTo(REPEAT_LIMIT + 1))
    expect(() => countRepeat(['#/shared', `#/own/${index}`])).not.toThrow();
});

it('counts every way to a declaration once nothing in the combination is new', () => {
  const countRepeat = createRepeatCounter();
  countRepeat(['#/a', '#/b']);
  const half = countTo(REPEAT_LIMIT / 2).map(() => '#/a');
  countRepeat(half);
  countRepeat(half);
  expect(() => countRepeat(['#/b'])).toThrow('Schema budget exceeded at #/a');
});

it('counts a question where a declaration stands like a declaration', () => {
  const countRepeat = createRepeatCounter();
  countRepeat(['#/a']);
  countRepeat(['#/a'], REPEAT_LIMIT - 1);
  expect(() => countRepeat(['#/a'])).toThrow('Schema budget exceeded at #/a');
});

it('names the declaration that comes back most often, the limit and what to do', () => {
  const countRepeat = createRepeatCounter();
  countRepeat(['#/a', '#/b']);
  countRepeat(['#/b']);
  const many = countTo(REPEAT_LIMIT).map((at) => (at % 2 ? '#/a' : '#/b'));
  expect(() => countRepeat(many)).toThrow(
    expect.objectContaining({
      code: 'SCHEMA_FORM_ERROR.BUDGET_EXCEEDED',
      message: expect.stringMatching(
        /at #\/b: .* 2 combinations, .* 30001 declarations where 30000 are allowed\. State fewer conditions/,
      ),
      details: {
        schemaPath: '#/b',
        phase: 'compile',
        count: 30_001,
        limit: 30_000,
      },
    }),
  );
});

it('keeps one count for each stage', () => {
  const spent = createRepeatCounter();
  spent(['#/a']);
  spent(countTo(REPEAT_LIMIT).map(() => '#/a'));
  const fresh = createRepeatCounter();
  fresh(['#/a']);
  expect(() => fresh(['#/a'])).not.toThrow();
});
