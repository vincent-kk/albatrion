import { resolve } from 'node:path';
import { expect, it } from 'vitest';

import { judgeModelAnswer } from './fixtures/judgeModelAnswer';
import { readModelAnswers } from './fixtures/modelAnswers';
import { offerTypesInstead } from './fixtures/offerTypesInstead';

const TABLE = resolve(
  __dirname,
  '../../../../tools/model-scenes/boundary-answers.jsonl',
);
const ORIGIN = 'alternative-types/';

/**
 * A field that offers its types with alternatives meets the other declarations as one that lists them in `type`. The model
 * takes the alternatives one by one, so its answers to the forms with `type` are the expected ones.
 */
it('settles a field that offers its types as one that states them', () => {
  const different: string[] = [];
  let respelled = 0;
  for (const answer of readModelAnswers(TABLE)) {
    if (!String(answer.name).startsWith(ORIGIN)) continue;
    const { schema, count } = offerTypesInstead(answer.schema, respelled);
    respelled += count;
    const [stated, offered] = [answer, { ...answer, schema }].map(judgeModelAnswer);
    if (JSON.stringify(stated) !== JSON.stringify(offered))
      different.push(`${answer.name} ${JSON.stringify(offered)}`);
  }
  expect(different).toEqual([]);
  expect(respelled).toBeGreaterThan(2400);
});
