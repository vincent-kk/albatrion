import { describe, expect, it } from 'vitest';

import { createDispatchTree } from '../../../__tests__/fixtures/createDispatchTree';
import type { DispatchTestNode } from '../../../__tests__/fixtures/createDispatchTree';
import { WriteOption } from '../../../foundations/types/value';
import { dispatchMount } from '../../dispatch';
import { fragmentOwnershipSchemas } from './fixtures/fragmentOwnershipSchemas';
import { pinPresentReadings } from './fixtures/pinPresentReadings';

/**
 * Read the public state flags that the control layers decide, for every node in the tree.
 * @param root - Mounted root
 * @returns Path, read-only, disabled and visible flags in depth-first order
 */
const readFlags = (root: DispatchTestNode) => {
  const flags: unknown[] = [];
  const visit = (node: DispatchTestNode) => {
    flags.push([node.path, node.isReadOnly, node.isDisabled, node.isVisible]);
    for (const child of node.children ?? []) visit(child);
  };
  visit(root);
  return flags;
};

describe('P-08 fragment ownership matches the pre-P-08 rescan', () => {
  it('covers every fixture scene in the literal case table', () => {
    expect(fragmentOwnershipSchemas).toHaveLength(8);
  });

  it.each([
    'property named properties',
    'nested fragments',
    'sibling prefixes',
    'items fragment',
    'prefixItems fragment',
    'additionalItems fragment',
    'unselected child declaration and ordered field groups',
    'gated fragment',
  ])('gives the reference layers for %s', (label) => {
    const scene = fragmentOwnershipSchemas.find(
      (candidate) => candidate.label === label,
    );
    if (!scene) throw new Error(`Missing fixture scene: ${label}`);
    const { root } = createDispatchTree(scene.schema);
    const readings = scene.values.map((value) => {
      dispatchMount(root, value, WriteOption.Overwrite);
      return { outputValue: root.__outputValue__, flags: readFlags(root) };
    });
    pinPresentReadings(readings);
  });
});
