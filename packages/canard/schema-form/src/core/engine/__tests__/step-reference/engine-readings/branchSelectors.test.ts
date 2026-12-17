import { expect, it } from 'vitest';

import { settleFieldNodeMount as loadFieldNodeAtMount } from '../../../processes/calculate';
import { WriteOption } from '../../../foundations/types/value';
import { createTestTree } from '../../fixtures/createTestTree';
import {
  activeAlternatives,
  discriminatedBranches,
  plainBranches,
} from '../branchSelectors';

it('does not use a branch’s const to select the shared declaration of a plain oneOf', () => {
  const { root, blueprint } = createTestTree(plainBranches);
  const shared = blueprint.nodes.find(({ path }) => path === '/shared');
  expect(
    shared?.declarations.map(({ context, gates }) => [context, gates.length]),
  ).toEqual([
    ['declaration', 0],
    ['declaration', 0],
  ]);
  loadFieldNodeAtMount(root, { tag: 'left' }, WriteOption.Overwrite);
  expect(root.__outputValue__).toEqual({ tag: 'left', left: 'L', right: 'R' });
});

it('chooses a branch by the explicit discriminator tag', () => {
  const { root } = createTestTree(discriminatedBranches);
  loadFieldNodeAtMount(root, { tag: 'right' }, WriteOption.Overwrite);
  expect(root.__outputValue__).toEqual({
    tag: 'right',
    shared: 'right',
    right: 'R',
  });
});

it('allows both satisfied active branches of an anyOf', () => {
  const { root } = createTestTree(activeAlternatives);
  loadFieldNodeAtMount(root, { enabled: true }, WriteOption.Overwrite);
  expect(root.__outputValue__).toEqual({
    enabled: true,
    left: 'L',
    right: 'R',
  });
});
