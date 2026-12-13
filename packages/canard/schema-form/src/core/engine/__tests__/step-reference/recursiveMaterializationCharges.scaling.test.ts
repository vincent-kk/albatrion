import { expect, it } from 'vitest';

import { causalBudgetTree } from './fixtures/causalBudgetTree';
import { step } from './step';

it('charges repeated holders from the root of a finite binary tree', () => {
  const schema = causalBudgetTree(['left', 'right'], 'own', 6);
  const paths: string[] = [];
  const result = step(
    schema,
    undefined,
    { kind: 'load', value: {} },
    {},
    0,
    (event) => {
      if (event.kind === 'materialize') paths.push(...event.paths);
    },
  );
  expect(result.error).toBeUndefined();
  expect(paths).toHaveLength(114);
  expect(paths).toContain('/left/right/left/right');
});
