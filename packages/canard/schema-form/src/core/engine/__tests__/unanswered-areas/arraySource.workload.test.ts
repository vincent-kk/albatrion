import { expect, it } from 'vitest';

import { divideForms } from '../fixtures/divideForms';
import { listObjectForms } from './fixtures/listObjectForms';
import { createSourceCheck } from './fixtures/listUncoveredOutputs';
import { playForm } from './fixtures/playForm';

const { parts, names, judged } = divideForms(listObjectForms());
const distinct = new Set<string>();
let compared = 0;

it.each(parts)(
  'shows below an array only what its source holds, from %s on',
  (_first, part) => {
    const uncovered: string[] = [];
    const failed: string[] = [];
    for (const { form: named } of part) {
      const { name, ...form } = named;
      if (form.inject) continue;
      const checkSources = createSourceCheck(form.schema);
      const readings = playForm(named, undefined, (root) => {
        const checked = checkSources(root);
        compared += checked.compared;
        uncovered.push(...checked.uncovered.map((line) => name + ' ' + line));
      });
      if (typeof readings === 'string') continue;
      distinct.add(JSON.stringify(form));
      const failure = readings.find((reading) => reading.failure)?.failure;
      if (failure) failed.push(name + ' ' + failure);
    }
    expect(uncovered).toEqual([]);
    expect(failed).toEqual([]);
  },
);

/** Counted by the tests above, so it holds only when all of them run. */
it('walks every form once', () => {
  expect(judged).toEqual(names);
  expect({ forms: distinct.size, compared }).toEqual({
    forms: 4826,
    compared: 48_217,
  });
});
