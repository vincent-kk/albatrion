import { expect, it } from 'vitest';

import { listObjectForms } from './fixtures/listObjectForms';
import { createSourceCheck } from './fixtures/listUncoveredOutputs';
import { playForm } from './fixtures/playForm';

it('shows below an array only what its source holds', () => {
  const uncovered: string[] = [];
  const failed: string[] = [];
  const distinct = new Set<string>();
  let compared = 0;
  for (const [{ name, ...form }] of listObjectForms()) {
    if (form.inject) continue;
    const checkSources = createSourceCheck(form.schema);
    const readings = playForm({ name, ...form }, undefined, (root) => {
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
  expect({ forms: distinct.size, compared }).toEqual({
    forms: 3600,
    compared: 30_456,
  });
});
