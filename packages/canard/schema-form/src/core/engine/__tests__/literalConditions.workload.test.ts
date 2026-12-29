import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { expect, it } from 'vitest';

import { dropLiteralConditions } from './fixtures/dropLiteralConditions';
import { type ModelAnswer, createAnswerSchema } from './fixtures/modelAnswers';
import { observeShown } from './fixtures/observeShown';

/** The model tells the values of these forms and not what a field shows. */
const TABLE = fileURLToPath(
  new URL('../../../../tools/model-scenes/boundary-answers.jsonl', import.meta.url),
);
const FORMS = readFileSync(TABLE, 'utf8')
  .split('\n')
  .filter((line) => line.includes('"active":true'))
  .map((line): ModelAnswer => JSON.parse(line));
const readOrigin = ({ name }: ModelAnswer) => String(name).split('/')[0];

it('finds the forms with a literal `active: true`', () => {
  expect(FORMS.length).toBeGreaterThanOrEqual(1112);
});

it.each([...new Set(FORMS.map(readOrigin))])(
  'shows a form with `active: true` as the same form without it, after every input: %s',
  (origin) => {
    const different = FORMS.filter((form) => {
      if (readOrigin(form) !== origin) return false;
      const schema = createAnswerSchema(form);
      const written = observeShown({ ...form, schema });
      const without = observeShown({ ...form, schema: dropLiteralConditions(schema) });
      return JSON.stringify(written) !== JSON.stringify(without);
    });
    expect(different.map(({ name }) => name)).toEqual([]);
  },
);
