import { expect, it } from 'vitest';

import type { BlueprintNode } from '../../../../structures/blueprint';
import { blueprint } from '../../compile';

const number = { type: 'number' };

/** `box` has two pieces under a condition each: one with `a`, one with `in`, which holds `b`. Both declare `s`. */
const open = () =>
  blueprint({
    type: 'object',
    properties: {
      on: number,
      box: {
        type: 'object',
        allOf: [
          {
            controls: { active: '../on === 1' },
            properties: { a: number, s: number },
          },
          {
            controls: { active: '../on === 2' },
            properties: {
              in: { type: 'object', properties: { b: number } },
              s: number,
            },
          },
        ],
      },
    },
  });

/** Find the child template of a name. */
const enter = (node: BlueprintNode, name: string): BlueprintNode => {
  node.materializeChildren?.();
  return node.childEntries.find((entry) => entry.name === name)!.node;
};
/** The conditions of a template's declarations. */
const readConditions = ({ declarations }: BlueprintNode) =>
  declarations.map(({ gates }) => gates.map(({ schemaPath }) => schemaPath));
const withoutGates = ({ declarations }: BlueprintNode) =>
  declarations.map((declaration) => ({ ...declaration, gates: [] }));

it('gives the children of a template the conditions of the declarations it is made again for', () => {
  const box = enter(open().root, 'box');
  const free = box.rebind!(withoutGates(box));
  expect(readConditions(enter(free, 'a'))).toEqual([[]]);
  expect(readConditions(enter(enter(free, 'in'), 'b'))).toEqual([[]]);
  const [first, second] = [0, 1].map(
    (index) => `#/properties/box/allOf/${index}/controls/active`,
  );
  expect(readConditions(enter(box, 'a'))).toEqual([[first]]);
  expect(readConditions(enter(enter(box, 'in'), 'b'))).toEqual([[second]]);
});

it('keeps the place, the kind and the strategy, and builds a child anew where its inputs change places', () => {
  const box = enter(open().root, 'box');
  const { path, schemaPath, kind, strategyCapability } = box;
  const free = withoutGates(box);
  const last = free.length - 1;
  const same = box.rebind!(free);
  const turned = box.rebind!(
    free.map((declaration, index) => ({
      ...declaration,
      order: [last - index],
    })),
  );
  expect(turned).toMatchObject({ path, schemaPath, kind, strategyCapability });
  expect(enter(turned, 'a')).toBe(enter(same, 'a'));
  expect(enter(turned, 's')).not.toBe(enter(same, 's'));
});

it('builds one level when it is asked for, and shares it with every use that comes out the same', () => {
  const box = enter(open().root, 'box');
  const [one, other] = [0, 1].map(() => box.rebind!(withoutGates(box)));
  expect(one.childEntries).toEqual([]);
  const inner = enter(one, 'in');
  expect(inner.childEntries).toEqual([]);
  expect(enter(other, 'in')).toBe(inner);
  expect(enter(box, 'in')).not.toBe(inner);
});

it('adds the templates to the tables of the published blueprint, also in a form without a recursion', () => {
  const form = open();
  const box = enter(form.root, 'box');
  const free = box.rebind!(withoutGates(box));
  const inner = enter(free, 'in');
  for (const node of [free, inner, enter(inner, 'b')])
    expect(form.nodes[node.id]).toBe(node);
  const fragment = form.fragments[inner.declarations[0].fragmentId];
  expect(form.fragments[fragment.ways[0].holderId].schemaPath).toBe(
    '#/properties/box/allOf/1',
  );
});

it('keeps the type each declaration gives the field, over the children of the new template', () => {
  const string = { type: 'string' };
  const { root } = blueprint({
    type: 'object',
    properties: {
      on: number,
      box: { type: 'object', properties: { a: string } },
    },
    allOf: [
      { controls: { active: '/on === 1' }, properties: { box: number } },
      {
        controls: { active: '/on === 2' },
        properties: { box: { type: 'object', properties: { b: string } } },
      },
    ],
  });
  const box = enter(root, 'box');
  const again = box.rebind!(withoutGates(box));
  const readRows = ({ declarationRows }: BlueprintNode) =>
    [...declarationRows!].map(([id, { kind, strategyCapability }]) => ({
      id,
      kind,
      strategyCapability,
    }));
  expect(readRows(box)).not.toEqual([]);
  expect(readRows(again)).toEqual(readRows(box));
  again.materializeChildren!();
  for (const row of again.declarationRows!.values())
    expect(row.childEntries).toBe(again.childEntries);
});
