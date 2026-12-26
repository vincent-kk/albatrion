import { expect, it } from 'vitest';

import { judgeModelAnswer } from './fixtures/judgeModelAnswer';
import { FAILS_TO_OPEN, readModelAnswers } from './fixtures/modelAnswers';

/** Forms the engine refuses, by the name of the refusal. */
const REFUSED = {
  array: 9,
  arrayProperties: 15,
  'controls.inject': 464,
  gate: 201,
  'options.terminal': 195,
  overlay: 10,
  'position-container': 106,
  'position-feeds-items': 66,
  'position-gated-chain': 112,
  'position-reader-inside': 55,
  ref: 53,
  union: 6,
};

/**
 * Forms whose answer the engine does not give yet, deferred in KNOWN-DEFECTS.md.
 */
const DEFERRED = [
  'moved-row-with-list-of-two-fragments input 1 output:',
  'list-over-leaving-object input 2 /c/0:',
  'rows-declared-after-leaving input 2 /s/0:',
  'condition-reads-place-hidden-by-its-fragment input 0 /q:',
  'moved-row-onto-null-row input 2 output:',
  'list-over-leaving-number input 2 /c/0:',
  'rows-written-as-their-list-hides input 2 output:',
  'condition-reads-below-a-number-of-a-fragment input 0 /q:',
  'output-setting-beside-a-reference input 0 output:',
  'rules-read-below-a-number-or-object-that-holds-a-list input 0 /q:',
  'list-written-as-a-number-leaves-and-returns-a-list input 1 /d/0:',
  'undeclared-row-of-a-list-a-number-held input 1 output:',
  'undeclared-row-read-by-the-input-that-writes-it input 1 /o:',
  'row-condition-reads-a-key-beside-another-row-type input 1 /d/0/f:',
  'formula-in-rows-of-a-list-that-loses-its-value input 1 /d:',
  'object-given-a-number-where-nothing-was-declared input 1 /p:',
  'rows-of-a-list-another-type-held input 1 /d/0/g:',
  'row-fragment-applied-as-its-list-hides input 2 /d/0/v:',
  'list-in-a-row-whose-fragment-declares-its-items input 1 output:',
  'row-under-a-conflict-shows-again input 1 output:',
  // The cause of `condition-reads-place-hidden-by-its-fragment`.
  'arrivals 108 input 0',
  FAILS_TO_OPEN + ' load: UNKNOWN_JSON_SCHEMA',
  // The cause of `rules-read-below-a-number-or-object-that-holds-a-list`.
  'listArrivals 181 input 0',
  // The cause of `rows-written-as-their-list-hides`.
  'enterings 145 input 3',
  // The cause of `rows-of-a-list-another-type-held`.
  'enterings 185 input 1',
];

it('settles every served form as the model answers', () => {
  const refused: Record<string, number> = {};
  const different: string[] = [];
  for (const answer of readModelAnswers()) {
    const verdict = judgeModelAnswer(answer);
    if (verdict.kind === 'same') continue;
    if (verdict.kind === 'refused') {
      refused[verdict.refusal] = (refused[verdict.refusal] ?? 0) + 1;
      continue;
    }
    const input = `input ${verdict.index}`;
    if (verdict.error !== undefined)
      different.push(
        `${answer.name} ${verdict.index ? input : 'load'}: ${verdict.error}`,
      );
    else different.push(`${answer.name} ${input} ${verdict.path}:`);
  }
  expect({
    different: different.map((verdict) => verdict.split(' ', 4).join(' ')),
    refused,
  }).toEqual({
    different: DEFERRED,
    refused: REFUSED,
  });
});
