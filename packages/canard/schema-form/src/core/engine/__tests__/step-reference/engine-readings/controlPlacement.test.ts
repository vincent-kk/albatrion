import { expect, it } from 'vitest';

import { settleFieldNodeMount as loadFieldNodeAtMount } from '../../../processes/calculate';
import { WriteOption } from '../../../foundations/types/value';
import { createTestTree } from '../../fixtures/createTestTree';
import { defaultPlacements } from '../defaultPlacements';
import {
  fieldInjectionPair,
  injectControlPlacements,
} from '../injectControlPlacements';

it.each([
  ['node', 'fields', 'node'],
  ['node', 'fragment', 'fragment'],
  ['fields', 'fragment', 'fragment'],
] as const)(
  'chooses between %s and %s defaults by declaration order',
  (first, second, value) => {
    const { root } = createTestTree(defaultPlacements(first, second));
    loadFieldNodeAtMount(root, {}, WriteOption.Overwrite);
    expect(root.__outputValue__).toEqual({ value });
  },
);

it.each([
  ['node', 'fields'],
  ['node', 'fragment'],
  ['fields', 'fragment'],
] as const)(
  'rejects an injectTo pair in %s and %s control groups',
  (first, second) => {
    expect(() =>
      createTestTree(injectControlPlacements(first, second)),
    ).toThrow(/injectTo/);
  },
);

it('allows injections on field schemas declared inside a fragment', () => {
  const { root } = createTestTree(fieldInjectionPair);
  loadFieldNodeAtMount(root, { source: 'input' }, WriteOption.Overwrite);
  expect(root.__outputValue__).toEqual({
    source: 'input',
    target: 'fragment property',
  });
});
