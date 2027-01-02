import { expect, it } from 'vitest';

import { settleFieldNodeMount as loadFieldNodeAtMount } from '../../../processes/calculate';
import { createTestTree } from '../../fixtures/createTestTree';
import { ancestorAddress } from '../front-end-parity/ancestorAddress';
import {
  alternativeAdmission,
  nestedConjunction,
  scopedFieldControls,
} from '../nestedConjunction';

it.each([
  [true, true, 2],
  [true, false, '2'],
  [false, true, '2'],
] as const)(
  'conjoins the outer if and inner active on the deep declaration (%s, %s)',
  (enabled, ready, value) => {
    const { root, blueprint } = createTestTree(nestedConjunction);
    const target = '/box/inner/value';
    const leaf = blueprint.nodes.find(({ path }) => path === target);
    expect(
      leaf?.declarations.map(({ gates }) =>
        gates.map(({ kind, hostEdges }) => [
          kind,
          ancestorAddress(target, hostEdges.length),
        ]),
      ),
    ).toEqual([
      [],
      [
        ['if', ''],
        ['active', '/box'],
      ],
    ]);
    loadFieldNodeAtMount(
      root,
      { enabled, box: { ready, inner: { value: '2' } } },
    );
    expect(root.__outputValue__).toEqual({
      enabled,
      box: { ready, inner: { value } },
    });
  },
);

it('hides a field while the active of an applied additional declaration fails', () => {
  const { root } = createTestTree({
    type: 'object',
    properties: { flag: { type: 'boolean' } },
    allOf: [
      {
        controls: { active: true },
        properties: { flag: { controls: { active: false } } },
      },
    ],
  });
  loadFieldNodeAtMount(root, { flag: true });
  expect(root.__childrenByName__?.flag).toBeUndefined();
  expect(root.__outputValue__).toEqual({});
});

it('hides a field while the active of its base declaration fails', () => {
  const { root } = createTestTree(alternativeAdmission);
  loadFieldNodeAtMount(root, {});
  expect(root.__childrenByName__?.label).toBeUndefined();
  expect(root.__outputValue__).toEqual({});
});

it.each([
  [true, true],
  [false, false],
])(
  'requires the owner’s gate before a fields active gate can admit a child (%s)',
  (enabled, isLive) => {
    const { root } = createTestTree(scopedFieldControls);
    loadFieldNodeAtMount(
      root,
      { enabled, box: { label: 'x' } },
    );
    expect(
      root.__childrenByName__?.box?.__childrenByName__?.label !== undefined,
    ).toBe(isLive);
  },
);
