import { expect, it } from 'vitest';

import type { AuthoredSchema } from '@/schema-form/core/engine/foundations/types/jsonSchema';
import { blueprint } from '@/schema-form/core/engine/processes/compile';
import { buildFieldNodeTree, mountFieldNode } from '@/schema-form/core/surface';

import type { EdgeInput } from '../../../../structures/contract/types/graphInput';
import { buildGraphInput } from '../buildGraphInput';

/**
 * The tag of a branch is declared twice: with the condition of its branch, and as a copy without it that admits the values
 * of every branch while none is chosen (`ContributionInput.admissionOnly`).
 */
const number = { type: 'number' };
/** An object whose first branch, for the tag 0, declares the tag with what a test adds. */
const tagged = (tag: object) => ({
  type: 'object',
  properties: { v: number, kind: number },
  controls: { discriminator: 'kind' },
  oneOf: [
    { properties: { kind: { ...number, const: 0, ...tag } } },
    { properties: { kind: { ...number, const: 1 }, b: number } },
  ],
});
const form = (tag: object) =>
  ({
    type: 'object',
    properties: { p: tagged(tag), q: number },
  }) as AuthoredSchema;

it('gives a copy that only admits a tag no setting of the branch', () => {
  const inject = () => ({ '/q': 4 });
  const { root } = buildGraphInput(
    blueprint(
      form({
        default: 0,
        readOnly: true,
        controls: {
          inject,
          derived: '../v',
          visible: '../v > 0',
          watch: '../v',
        },
      }),
    ),
  );
  const below = (edge: EdgeInput, child: string) =>
    edge.layout().properties.filter(({ name }) => name === child);
  const copies = below(below(root, 'p')[0], 'kind').flatMap(
    ({ contributions }) => contributions,
  );
  const settings = copies.map(({ admissionOnly, ...contribution }) => [
    admissionOnly,
    ['default', 'derived', 'flags', 'inject', 'readOnly', 'watch'].filter(
      (name) => name in contribution,
    ),
  ]);
  // One copy for each branch.
  expect(settings.filter(([isCopy]) => isCopy)).toEqual([
    [true, []],
    [true, []],
  ]);
  expect(settings).toContainEqual([
    false,
    ['default', 'derived', 'flags', 'inject', 'readOnly', 'watch'],
  ]);
});

/** Every output is the answer of the Lean model. */
it.each([
  ['no tag', { p: { v: 1 } }, { p: { v: 1 } }],
  ['the tag of another branch', { p: { kind: 1 } }, { p: { kind: 1 } }],
  ['no object', {}, {}],
  ['the tag of its branch', { p: { kind: 0 } }, { p: { kind: 0 }, q: 4 }],
])('runs the handler of a tag for its branch alone: %s', (_, data, output) => {
  const inject = () => ({ '/q': 4 });
  const root = buildFieldNodeTree({
    jsonSchema: form({ controls: { inject } }) as any,
    defaultValue: data,
  });
  mountFieldNode(root);
  expect(root.outputValue).toEqual(output);
});

/** Every output is the answer of the Lean model. */
it.each([
  ['the tag of another branch', { p: { kind: 1 } }],
  ['no tag', { p: { v: 2 } }],
  ['the tag of its branch', { p: { v: 1, kind: 0 } }],
])('leaves a tag shown by the condition of one branch: %s', (_, data) => {
  const root = buildFieldNodeTree({
    jsonSchema: form({ controls: { active: '../v === 1' } }) as any,
    defaultValue: data,
  });
  mountFieldNode(root);
  expect(root.outputValue).toEqual(data);
  expect(root.find('/p/kind')).not.toBeNull();
});

/** Every output is the answer of the Lean model. */
const open = { oneOf: [{ properties: { kind: { ...number, default: 3 } } }] };
const host = {
  type: 'object',
  controls: { discriminator: 'kind' },
  oneOf: [{ properties: { kind: { ...number, const: 1 } } }],
};
it.each([
  ['a host that does not state its tag', { ...host, allOf: [open] }, {}, {}],
  ['no tag', { type: 'object', allOf: [open] }, {}, { kind: 3 }],
  [
    'a host in an open alternative that does not state its tag, beside its target that does',
    {
      type: 'object',
      $defs: { D: open.oneOf[0] },
      oneOf: [{ properties: { o: { ...host, $ref: '#/$defs/D' } } }],
    },
    { o: {} },
    {},
  ],
  [
    'a host in an open alternative that states the tag with the setting',
    { type: 'object', oneOf: [{ properties: { o: { ...host, ...open.oneOf[0] } } }] },
    { o: {} },
    { o: { kind: 3 } },
  ],
])('counts the empty field of a tag as a shape: %s', (_, schema, value, output) => {
  const root = buildFieldNodeTree({
    jsonSchema: schema as AuthoredSchema,
    defaultValue: value,
  });
  mountFieldNode(root);
  expect(root.outputValue).toEqual(output);
});
