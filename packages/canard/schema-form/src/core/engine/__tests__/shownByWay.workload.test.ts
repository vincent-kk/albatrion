import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { expect, it } from 'vitest';

import { applyAnswerStep } from './fixtures/applyAnswerStep';
import { keepOpenWays } from './fixtures/keepOpenWays';
import { listShown, openForm } from './fixtures/listShown';
import { type ModelAnswer, createAnswerSchema } from './fixtures/modelAnswers';

/** The model does not tell the schema a field shows, so no answer table can judge it. */
const TABLE = fileURLToPath(
  new URL('../../../../tools/model-scenes/boundary-answers.jsonl', import.meta.url),
);
const readForms = (origin: string): ModelAnswer[] =>
  readFileSync(TABLE, 'utf8')
    .split('\n')
    .filter((line) => line.startsWith(`{"name":"${origin}/`))
    .map((line) => JSON.parse(line));

it.each(['settings-by-way', 'handlers-by-way'])(
  'shows what the form shows in which only the open ways are written, after every input: %s',
  (origin) => {
    const forms = readForms(origin);
    expect(forms.length).toBeGreaterThanOrEqual(112);
    for (const form of forms) {
      const root = openForm(createAnswerSchema(form), form.initial);
      const compare = (input: number) => {
        const value = root.value as Record<string, unknown>;
        const alone = openForm(keepOpenWays(form.schema, value), value);
        expect(listShown(root), `${form.name}, input ${input}`).toEqual(listShown(alone));
      };
      compare(0);
      form.steps.forEach((step, index) => {
        applyAnswerStep(root, structuredClone(step));
        compare(index + 1);
      });
    }
  },
);
