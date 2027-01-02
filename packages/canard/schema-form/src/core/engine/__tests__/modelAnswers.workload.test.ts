import { expect, it } from 'vitest';

import { divideForms } from './fixtures/divideForms';
import { judgeModelAnswer } from './fixtures/judgeModelAnswer';
import { readModelAnswers } from './fixtures/modelAnswers';

/** Forms the engine refuses, by the name of the refusal. */
const REFUSED = {
  derivedContainer: 44,
  'options.terminal': 203,
};

const { parts, names, judged } = divideForms(readModelAnswers());
const refused: Record<string, number> = {};

it.each(parts)(
  'settles every served form as the model answers, from %s on',
  (_first, part) => {
    const different: string[] = [];
    for (const answer of part) {
      const verdict = judgeModelAnswer(answer);
      if (verdict.kind === 'same') continue;
      if (verdict.kind === 'refused') {
        refused[verdict.refusal] = (refused[verdict.refusal] ?? 0) + 1;
        continue;
      }
      const input = `input ${verdict.index}`;
      const difference =
        verdict.error !== undefined
          ? `${answer.name} ${verdict.index ? input : 'load'}: ${verdict.error}`
          : `${answer.name} ${input} ${verdict.path}:`;
      different.push(difference.split(' ', 4).join(' '));
    }
    expect(different).toEqual([]);
  },
);

/** Counted by the tests above, so it holds only when all of them run. */
it('judges every form once and refuses only what is listed', () => {
  expect(judged).toEqual(names);
  expect(refused).toEqual(REFUSED);
});
