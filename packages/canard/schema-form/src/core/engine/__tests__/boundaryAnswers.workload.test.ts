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
  array: 26,
  arrayProperties: 35,
  'controls.inject': 323,
  'position-container': 580,
  'position-feeds-items': 141,
  'position-gated-chain': 70,
  'position-reader-inside': 447,
  ref: 17,
  union: 7,
};

/** Forms whose answer the engine does not give yet, by cause: a name of KNOWN-DEFECTS.md (step 03) or a description. */
const DEFERRED: Record<string, readonly string[]> = {
  // The cause below has no row in KNOWN-DEFECTS.md.
  'a condition reads a trailing row that the list trims': [
    'position-design/no-items-trimmed',
  ],
  'formula-in-rows-of-a-list-that-loses-its-value': [
    'row-law/row-template/converted/1',
    'row-law/formula-signal/converted/5',
    'row-law/fragment-extra/raw/5',
    'row-law/context/missing/3',
    'row-law/default-signal/key/3',
    'row-law/row-template/outside/3',
    'row-law/minimal/fallback/2',
    'row-law/empty-before/raw/0',
    'row-law/switch-default/missing/0',
    'row-law/empty-before/spare/1',
    'row-law/switch-default/outside/1',
    'row-law/random/missing/33',
    'row-law/random/outside/108',
    'row-law/random/raw/277',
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
