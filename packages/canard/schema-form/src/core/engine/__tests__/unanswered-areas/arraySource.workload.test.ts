import { expect, it } from 'vitest';

import { listObjectForms } from './fixtures/listObjectForms';
import { createSourceCheck } from './fixtures/listUncoveredOutputs';
import { playForm } from './fixtures/playForm';

it('shows below an array only what its source holds', () => {
  const uncovered: string[] = [];
  const distinct = new Set<string>();
  for (const [{ name, ...form }] of listObjectForms()) {
    if (form.inject) continue;
    const listUncovered = createSourceCheck(form.schema);
    const readings = playForm({ name, ...form }, undefined, (root) =>
      uncovered.push(...listUncovered(root).map((line) => name + ' ' + line)),
    );
    if (typeof readings !== 'string') distinct.add(JSON.stringify(form));
  }
  expect(uncovered).toEqual([]);
  expect(distinct.size).toBeGreaterThan(3000);
});
