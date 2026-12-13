import { expect, it } from 'vitest';

import { getItemEntries } from '../../../blueprint';
import type { FieldSource } from '../../types/sourceState';
import { settleEquations } from '../utils/graph/settleEquations';
import { readStoredHost } from '../utils/source/readStoredHost';
import { makeSolveInput } from './makeSolveInput';

it('reads deferred recursive contents from the host candidate instead of the earlier installation', () => {
  const input = makeSolveInput(
    {
      type: 'object',
      properties: {
        tree: { $ref: '#/$defs/entry' },
        show: { type: 'boolean' },
      },
      $defs: {
        entry: {
          type: ['object', 'null'],
          properties: {
            leaf: { type: 'number' },
            ignored: { type: 'number', controls: { derived: '42' } },
            children: {
              type: 'array',
              controls: { active: '/show' },
              items: { $ref: '#/$defs/entry' },
            },
          },
        },
      },
    },
    { tree: { children: [] }, show: true },
  );
  const { root } = settleEquations(input, false);
  const tree = root.children[0];
  const projected = tree.children.find(
    ({ pointer }) => pointer === '/tree/children',
  )!;
  const array = projected.template;
  const first = getItemEntries(array, 0)[0].node;
  const leaf = tree.template.childEntries.find(
    ({ name }) => name === 'leaf',
  )!.node;
  const ignored = tree.template.childEntries.find(
    ({ name }) => name === 'ignored',
  )!.node;
  expect(first.materializeChildren).toBeDefined();
  expect(first.childEntries).toHaveLength(0);

  const host: FieldSource = {
    ...projected.source,
    storage: 'split',
    rawContainer: 'array',
    object: undefined,
    array: { length: 1, rawExtras: [] },
    value: undefined,
  };
  const bind = (
    owner: FieldSource,
    name: string | number,
    template: number,
    value: number | undefined,
  ): FieldSource => {
    const path = [...owner.path, name];
    const slot = input.resolveSourceSlot(path, template, owner.slot);
    const binding = { slot, path, template, parentSlot: owner.slot };
    return value === undefined
      ? {
          ...binding,
          storage: 'split',
          rawContainer: 'object',
          object: {},
          value: undefined,
        }
      : { ...binding, value };
  };
  const item = bind(host, 0, first.id, undefined);
  const wanted = bind(item, 'leaf', leaf.id, 7);
  const hidden = bind(item, 'ignored', ignored.id, 42);
  const candidate = new Map(
    [item, wanted, hidden].map((value) => [value.slot, value]),
  );
  const installed = new Map(candidate);
  installed.set(wanted.slot, {
    ...wanted,
    storage: 'whole',
    rawContainer: undefined,
    array: undefined,
    object: undefined,
    value: 3,
  });

  expect(
    readStoredHost(
      { ...input, sources: installed },
      {
        ...projected,
        source: host,
        children: [],
        candidateSources: candidate,
      },
    ),
  ).toEqual([{ leaf: 7 }]);
});
