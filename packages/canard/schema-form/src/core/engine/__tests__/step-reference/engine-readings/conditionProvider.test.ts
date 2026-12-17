import { expect, it } from 'vitest';

import { observeBoundaryScene } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/utils/observeBoundaryScene';

import { settleFieldNodeMount as loadFieldNodeAtMount } from '../../../processes/calculate';
import { WriteOption } from '../../../foundations/types/value';
import { createTestTree } from '../../fixtures/createTestTree';
import { predicateForm } from '../predicateForm';
import { catalogue } from '../scene-comparison/catalogue';

it.each([
  [7, 'large'],
  [4, 'small'],
] as const)(
  'runs the provided validator against the host view for %i',
  (input, result) => {
    const { root } = createTestTree(predicateForm);
    loadFieldNodeAtMount(root, { input }, WriteOption.Overwrite);
    expect(root.__outputValue__).toEqual({ input, result });
  },
);

it('keeps both branches inactive when the form has no validator', () => {
  const { root } = createTestTree(predicateForm);
  root.runtime.validator = undefined;
  loadFieldNodeAtMount(root, { input: 7 }, WriteOption.Overwrite);
  expect(root.__outputValue__).toEqual({ input: 7 });
});

it('reads the derived-null condition at load through the selected validator', async () => {
  const entry = catalogue.find(
    ({ line }) => line === 'settlement/derived-null-satisfies-if-at-load',
  );
  if (!entry) throw new Error('Missing derived-null guard scene');
  const observed = await observeBoundaryScene(entry.scene);
  expect(observed.sequential).toEqual({
    'value /u1': true,
    'types /u1': ['boolean'],
  });
});
