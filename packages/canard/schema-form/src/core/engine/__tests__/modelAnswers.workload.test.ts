import { expect, it } from 'vitest';

import { divideForms } from './fixtures/divideForms';
import { judgeModelAnswer } from './fixtures/judgeModelAnswer';
import { FAILS_TO_OPEN, readModelAnswers } from './fixtures/modelAnswers';

/** Forms the engine refuses, by the name of the refusal. */
const REFUSED = {
  array: 9,
  arrayProperties: 15,
  derivedContainer: 44,
  'options.terminal': 196,
  union: 6,
};

/**
 * Forms whose answer the engine does not give yet, deferred in KNOWN-DEFECTS.md.
 */
const DEFERRED = [
  FAILS_TO_OPEN + ' load: UNKNOWN_JSON_SCHEMA',
];
/**
 * Forms the tool of the model cannot answer. It gives a handler one number for an empty string and for no value, so its
 * handler sees no change when a piece starts to keep the empty string in the output. The handler of the engine does.
 */
const BEYOND_THE_TOOL = ['handler-reads-conditional-omit-empty input 1 /z:'];
const EXPECTED = [...BEYOND_THE_TOOL, ...DEFERRED];

const { parts, names, judged } = divideForms(readModelAnswers());
const refused: Record<string, number> = {};
const deferred: string[] = [];

it.each(parts)(
  'settles every served form as the model answers, from %s on',
  (_first, part) => {
    const different: string[] = [];
    for (const answer of part) {
      const verdict = judgeModelAnswer(answer);
      if (verdict.kind === 'same') continue;
      const refusal =
        verdict.kind === 'refused' && `${answer.name} load: ${verdict.refusal}`;
      if (refusal && EXPECTED.includes(refusal)) {
        deferred.push(refusal);
        continue;
      }
      if (verdict.kind === 'refused') {
        refused[verdict.refusal] = (refused[verdict.refusal] ?? 0) + 1;
        continue;
      }
      const input = `input ${verdict.index}`;
      const difference =
        verdict.error !== undefined
          ? `${answer.name} ${verdict.index ? input : 'load'}: ${verdict.error}`
          : `${answer.name} ${input} ${verdict.path}:`;
      const place = difference.split(' ', 4).join(' ');
      (EXPECTED.includes(place) ? deferred : different).push(place);
    }
    expect(different).toEqual([]);
  },
);

/** Counted by the tests above, so it holds only when all of them run. */
it('judges every form once and refuses and defers only what is listed', () => {
  expect(judged).toEqual(names);
  expect({ deferred, refused }).toEqual({
    deferred: EXPECTED,
    refused: REFUSED,
  });
});
