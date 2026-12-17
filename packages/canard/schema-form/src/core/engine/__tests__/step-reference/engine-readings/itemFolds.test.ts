import { expect, it } from 'vitest';

import { writeSettlementFixture as writeFieldNode } from '../../fixtures/writeSettlementFixture';
import { settleFieldNodeMount as loadFieldNodeAtMount } from '../../../processes/calculate';
import { FieldNodeWriteKind, WriteOption } from '../../../foundations/types/value';
import { createTestTree } from '../../fixtures/createTestTree';
import { itemFolds } from '../itemFolds';

it('uses authored wildcard candidates and discards the value on a type switch', () => {
  const { root, blueprint } = createTestTree(itemFolds);
  const list = blueprint.nodes.find(({ path }) => path === '/list');
  expect(list?.itemCandidates?.map(({ path, kind }) => [path, kind])).toEqual([
    ['/list/*', 'number'],
    ['/list/*', 'string'],
  ]);
  loadFieldNodeAtMount(
    root,
    { numeric: true, list: ['7'] },
    WriteOption.Overwrite,
  );
  const first = root.__childrenByName__?.list?.children?.[0];
  expect(root.__outputValue__).toEqual({ numeric: true, list: [7] });
  const numeric = root.__childrenByName__?.numeric;
  if (!numeric) throw new Error('Missing numeric selector');
  writeFieldNode(
    numeric,
    false,
    FieldNodeWriteKind.Input,
    WriteOption.Overwrite,
  );
  const replacement = root.__childrenByName__?.list?.children?.[0];
  expect(replacement).not.toBe(first);
  expect(root.__outputValue__).toEqual({ numeric: false, list: [null] });
  writeFieldNode(
    numeric,
    true,
    FieldNodeWriteKind.Input,
    WriteOption.Overwrite,
  );
  expect(root.__outputValue__).toEqual({ numeric: true, list: [null] });
});

it('assigns an items tuple fixed positions and gives additionalItems the list tail', () => {
  const { root, blueprint } = createTestTree({
    type: 'array',
    items: [{ type: 'string', default: 'empty' }, { type: 'number' }],
    additionalItems: { type: 'number' },
  });
  expect(blueprint.root.prefixItems?.map(({ path }) => path)).toEqual([
    '/0',
    '/1',
  ]);
  expect(blueprint.root.item?.declarations.map(({ order }) => order)).toEqual([
    [0, 2],
  ]);
  loadFieldNodeAtMount(root, [undefined, '2', '3'], WriteOption.Overwrite);
  expect(root.__outputValue__).toEqual(['empty', 2, 3]);
});
