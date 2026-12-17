import { expect, it } from 'vitest';

import { branchingBudgetForms } from './fixtures/causalBudgetForms';
import { observeCausalBudget } from './fixtures/observeCausalBudget';

it.each([
  { id: 2, charges: 4070, completedLayers: 9, depth: 12, members: 1024 },
  { id: 3, charges: 8313, completedLayers: 5, depth: 9, members: 1995 },
])(
  'refuses the next discovery layer of tree form $id',
  (expected) => {
    const form = branchingBudgetForms.find(({ name }) =>
      name.startsWith(expected.id + ' '),
    );
    if (!form) throw new Error('Missing recursive tree witness');
    const { result, charges, materializationLayers } =
      observeCausalBudget(form);
    expect(result.error?.kind).toBe('materialize');
    expect(charges).toBe(expected.charges);
    expect(materializationLayers).toBe(expected.completedLayers);
    const members = result.error?.members ?? [];
    expect(members).toHaveLength(expected.members);
    expect(
      Math.max(...members.map(({ path }) => path.split('/').length - 1)),
    ).toBe(expected.depth);
    expect(members.every(({ origin }) => origin !== undefined)).toBe(true);
  },
  20_000,
);

it('refuses a recursive layer shared by both targets of one fields gate', () => {
  const form = branchingBudgetForms.find(({ name }) => name.startsWith('4 '));
  if (!form) throw new Error('Missing shared fields witness');
  const { result, charges, materializationLayers } = observeCausalBudget(form);
  expect(result.error?.kind).toBe('materialize');
  expect(charges).toBe(2024);
  expect(materializationLayers).toBe(8);
  const members = result.error?.members ?? [];
  expect(members).toHaveLength(2046);
  expect(
    new Set(members.map(({ path }) => path.split('/').length - 1)),
  ).toEqual(new Set([10, 11]));
  expect(new Set(members.map(({ schemaPath }) => schemaPath))).toEqual(
    new Set(['#/$defs/node/controls/fields/0/controls/active']),
  );
  expect(new Set(members.map(({ origin }) => origin))).toEqual(
    new Set(['/left', '/left/right', '/right', '/right/left']),
  );
}, 20_000);
