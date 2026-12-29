import { expect, it } from 'vitest';

import { applyAnswerStep } from './fixtures/applyAnswerStep';
import { openForm } from './fixtures/listShown';
import { createAnswerSchema, readBoundaryAnswers } from './fixtures/modelAnswers';

/** The definition that states each default of the field `s`. */
const DEFINITIONS: Readonly<Record<number, string>> = { 1: 'X', 2: 'Y' };
const ROW_DEFAULT = /^(.*\/k\/\d+)\/s$/;

/**
 * The model does not tell what a field shows. Each definition states a title for a row and a default for its field `s`, so the
 * value the model gives `s` names the definition whose settings the row has to show.
 */
it('shows at a row without conditions the settings of the definition that supplies it, whichever place its template was compiled for', () => {
  const forms = readBoundaryAnswers('padded-rows');
  expect(forms).toHaveLength(384);
  const wrong: string[] = [];
  let rows = 0;
  for (const form of forms) {
    const root = openForm(createAnswerSchema(form), form.initial);
    form.reads.forEach(({ own }, input) => {
      if (input > 0)
        applyAnswerStep(root, structuredClone(form.steps[input - 1]!));
      for (const [address, value] of Object.entries(own)) {
        const row = ROW_DEFAULT.exec(address)?.[1];
        if (row === undefined) continue;
        rows++;
        const { title } = root.find(row)!.jsonSchema as { title?: string };
        if (title !== DEFINITIONS[value as number])
          wrong.push(`${form.name}, input ${input}, ${row}: ${title}`);
      }
    });
  }
  expect(rows).toBeGreaterThan(384 * 6);
  expect(wrong).toEqual([]);
});
