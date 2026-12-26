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
  gate: 200,
  'position-container': 447,
  'position-feeds-items': 24,
  'position-gated-chain': 56,
  'position-reader-inside': 177,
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
  'moved-row-onto-null-row': [
    'position-review/without-nullRows 1599',
    'position-review/without-nullRows 2382',
    'position-review/without-null-1-0',
    'leaving-audit/move-007',
    'leaving-audit/move-026',
    'leaving-audit/move-029',
    'leaving-audit/move-056',
    'leaving-audit/move-084',
    'leaving-audit/move-085',
    'leaving-audit/move-092',
    'leaving-audit/move-102',
    'leaving-audit/move-104',
    'leaving-audit/move-110',
    'leaving-audit/move-138',
    'leaving-audit/move-139',
    'leaving-audit/move-193',
    'leaving-audit/plain-remove-null',
  ],
  'undeclared-row-of-a-list-a-number-held': [
    'position-review/without-parent-6-4',
  ],
  // The causes below have no row in KNOWN-DEFECTS.md.
  'a list without items gets declared rows in the input that writes it': [
    'type-changes/t-listbare-rows-listbare-merge-2-0',
    'type-changes/t-listbare-rows-listbare-overwrite-2-0',
    'type-changes/t-listbare-rows-rows-merge-2-0',
    'type-changes/t-listbare-rows-rows-overwrite-2-0',
    'type-changes-null/n-listbare-rows-01-merge-2-0',
    'type-changes-null/o-listbare-rows-01-merge-2-0',
    'type-changes-null/n-listbare-rows-01-overwrite-2-0',
    'type-changes-null/o-listbare-rows-01-overwrite-2-0',
    'type-changes-null/n-listbare-rows-10-merge-2-1',
    'type-changes-null/o-listbare-rows-10-merge-2-1',
    'type-changes-null/n-listbare-rows-10-overwrite-2-1',
    'type-changes-null/o-listbare-rows-10-overwrite-2-1',
    'type-changes-null/n-listbare-rows-11-merge-2-0',
    'type-changes-null/o-listbare-rows-11-merge-2-0',
    'type-changes-null/n-listbare-rows-11-overwrite-2-0',
    'type-changes-null/o-listbare-rows-11-overwrite-2-0',
    'position-review/no-pos-2-0',
    'position-review/no-pos-2-1',
    'position-review/no-pos-2-2',
    'position-review/no-pos-2-3',
    'position-review/dormant-0-0-0',
    'position-review/dormant-0-0-1',
    'position-review/dormant-0-0-2',
    'position-review/dormant-0-0-3',
    'position-review/dormant-0-1-0',
    'position-review/dormant-0-1-1',
    'position-review/dormant-0-1-2',
    'position-review/dormant-0-1-3',
    'position-review/dormant-0-2-0',
    'position-review/dormant-0-2-1',
    'position-review/dormant-0-2-2',
    'position-review/dormant-0-2-3',
    'position-review/dormant-1-0-0',
    'position-review/dormant-1-0-1',
    'position-review/dormant-1-0-2',
    'position-review/dormant-1-0-3',
    'position-review/dormant-1-1-0',
    'position-review/dormant-1-1-1',
    'position-review/dormant-1-1-2',
    'position-review/dormant-1-1-3',
    'position-review/dormant-1-2-0',
    'position-review/dormant-1-2-1',
    'position-review/dormant-1-2-2',
    'position-review/dormant-1-2-3',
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
    'position-review/dormant-3-0-0',
    'position-review/dormant-3-0-1',
    'position-review/dormant-3-0-2',
    'position-review/dormant-3-0-3',
    'position-review/dormant-3-1-0',
    'position-review/dormant-3-1-1',
    'position-review/dormant-3-1-2',
    'position-review/dormant-3-1-3',
    'position-review/dormant-3-2-0',
    'position-review/dormant-3-2-1',
    'position-review/dormant-3-2-2',
    'position-review/dormant-3-2-3',
    'position-review/dormant-4-0-0',
    'position-review/dormant-4-0-1',
    'position-review/dormant-4-0-2',
    'position-review/dormant-4-0-3',
  ],
  'rows of a list that was already showing': [
    'rows-with-their-list/row-of-a-list-that-already-showed',
    'rows-with-their-list/one-input-hides-and-shows',
  ],
  'a conflict that begins depends on the order of the declarations': [
    'leaving-audit/clash-050',
    'leaving-audit/clash-128',
    'leaving-audit/clash-130',
    'leaving-audit/clash-153',
    'leaving-audit/clash-154',
    'leaving-audit/clash-165',
    'leaving-audit/clash-177',
    'leaving-audit/proof-conflict-merge-number-first',
    'leaving-audit/proof-conflict-overwrite-number-first',
  ],
  'a list shown by a formula has its empty rows without a value': [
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
  ],
  'rows a hidden list held undeclared are declared when it shows': [
    'position-review/outside-0-0',
    'position-review/outside-0-1',
    'position-review/outside-0-2',
    'position-review/outside-1-2',
    'position-review/outside-2-0',
    'position-review/outside-2-1',
    'position-review/outside-2-2',
    'position-review/outside-3-2',
  ],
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
