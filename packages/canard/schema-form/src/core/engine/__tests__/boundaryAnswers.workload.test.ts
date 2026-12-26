import { resolve } from 'node:path';
import { expect, it } from 'vitest';

import { judgeModelAnswer } from './fixtures/judgeModelAnswer';
import { readModelAnswers } from './fixtures/modelAnswers';

const TABLE = resolve(
  __dirname,
  '../../../../tools/model-scenes/boundary-answers.jsonl',
);

/** Forms the engine refuses, by the name of the refusal. */
const REFUSED = {
  addressedControl: 18,
  array: 5,
  arrayProperties: 4,
  'controls.inject': 156,
  gate: 203,
  'position-container': 576,
  'position-feeds-items': 139,
  'position-gated-chain': 70,
  'position-reader-inside': 447,
  ref: 17,
  union: 6,
};

/** Forms whose answer the engine does not give yet, by cause: a name of KNOWN-DEFECTS.md (step 03) or a description. */
const DEFERRED: Record<string, readonly string[]> = {
  'undeclared-row-read-by-the-input-that-writes-it': [
    'position-review/known-plain',
    'position-review/trim-0-3-1',
    'position-review/trim-0-3-0',
    'position-review/trim-0-4-1',
    'position-review/trim-0-4-0',
    'position-review/trim-1-3-1',
    'position-review/trim-1-3-0',
    'position-review/trim-1-4-1',
    'position-review/trim-1-4-0',
    'position-review/trim-2-3-1',
    'position-review/trim-2-3-0',
    'position-review/trim-2-4-1',
    'position-review/trim-2-4-0',
    'position-review/trim-3-3-1',
    'position-review/trim-3-3-0',
    'position-review/trim-3-4-1',
    'position-review/trim-3-4-0',
  ],
  'row-condition-reads-a-key-beside-another-row-type': [
    'position-review/without-listArrivals 375',
    'position-review/no-pos-1-0',
    'position-review/no-pos-1-3',
  ],
  'undeclared-row-of-a-list-a-number-held': [
    'position-review/without-parent-6-4',
    'position-review/dormant-2-0-0',
    'position-review/dormant-2-0-1',
    'position-review/dormant-2-0-2',
    'position-review/dormant-2-0-3',
    'position-review/dormant-2-1-0',
    'position-review/dormant-2-1-1',
    'position-review/dormant-2-1-2',
    'position-review/dormant-2-1-3',
    'position-review/dormant-2-2-0',
    'position-review/dormant-2-2-1',
    'position-review/dormant-2-2-2',
    'position-review/dormant-2-2-3',
  ],
  'rows-of-a-list-another-type-held': [
    'leaving-audit/later-013',
    'leaving-audit/later-025',
    'leaving-audit/later-114',
    'leaving-audit/later-132',
    'leaving-audit/later-152',
    'leaving-audit/later-160',
    'leaving-audit/later-161',
    'leaving-audit/later-196',
    'leaving-audit/proof-later-0',
    'leaving-audit/proof-later-1',
    'leaving-audit/proof-later-2',
    'leaving-audit/phase-overwrite-code-1',
    'feedback-review/control-types-list-number-rows-0-v-1',
    'feedback-review/control-types-list-object-rows-0-v-1',
  ],
  // The cause below has no row in KNOWN-DEFECTS.md.
  'a condition reads a trailing row that the list trims': [
    'position-design/no-items-trimmed',
  ],
};

it('settles every boundary form as the model answers', () => {
  const deferred = Object.values(DEFERRED).flat();
  const refused: Record<string, number> = {};
  const different = new Map<string, string>();
  for (const answer of readModelAnswers(TABLE)) {
    const verdict = judgeModelAnswer(answer);
    if (verdict.kind === 'refused')
      refused[verdict.refusal] = (refused[verdict.refusal] ?? 0) + 1;
    else if (verdict.kind === 'different')
      different.set(
        String(answer.name),
        `input ${verdict.index} ${verdict.error ?? verdict.path}`,
      );
  }
  expect({
    noLongerDifferent: deferred.filter((name) => !different.has(name)),
    newlyDifferent: [...different]
      .filter(([name]) => !deferred.includes(name))
      .map(([name, place]) => `${name}: ${place}`),
    refused,
  }).toEqual({ noLongerDifferent: [], newlyDifferent: [], refused: REFUSED });
});
