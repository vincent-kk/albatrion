import { expect, it } from 'vitest';

import type { FieldSource } from '../../types/sourceState';
import { solve } from '../solve';
import { makeSolveInput } from './makeSolveInput';

it('keeps a virtual group source-less when its binding has a container tag', () => {
  const input = makeSolveInput(
    {
      type: 'object',
      properties: { member: { type: 'number' } },
      options: { virtual: { group: { fields: ['member'] } } },
    },
    { member: 1 },
  );
  const group = input.blueprint.root.childEntries.find(
    ({ name }) => name === 'group',
  )?.node;
  if (!group) throw new Error('Expected the virtual group binding');
  const slot = input.resolveSourceSlot(['group'], group.id, 'root');
  const sources = new Map<string, FieldSource>(input.sources);
  sources.set(slot, {
    slot,
    parentSlot: 'root',
    path: ['group'],
    template: group.id,
    storage: 'split',
    value: undefined,
    rawContainer: 'object',
    object: {},
  });

  const result = solve({ ...input, sources });
  if (result.kind !== 'solved') throw new Error('Expected a complete solution');
  const grouped = [...result.view.fields.values()].find(
    ({ context }) => context.dataPath === '/group',
  );
  expect(grouped?.value).toEqual([1]);
  expect(grouped?.isMisfit).toBeUndefined();
});

it('uses the formula container for source presence at its children', () => {
  const input = makeSolveInput(
    {
      type: 'object',
      properties: {
        box: {
          type: 'object',
          controls: { derived: '({ supplied: [7] })' },
          properties: {
            supplied: { type: 'array', items: { type: 'number' } },
            omitted: { type: 'array', items: { type: 'number' } },
          },
        },
      },
    },
    {},
  );
  const box = input.blueprint.root.childEntries.find(
    ({ name }) => name === 'box',
  )?.node;
  const omitted = box?.childEntries.find(
    ({ name }) => name === 'omitted',
  )?.node;
  if (!box || !omitted) throw new Error('Expected the formula child bindings');
  const parentSlot = input.resolveSourceSlot(['box'], box.id, 'root');
  const path = ['box', 'omitted'];
  const slot = input.resolveSourceSlot(path, omitted.id, parentSlot);
  const sources = new Map<string, FieldSource>(input.sources);
  sources.set(slot, {
    slot,
    parentSlot,
    path,
    template: omitted.id,
    storage: 'split',
    value: undefined,
    rawContainer: 'object',
    object: {},
  });

  const result = solve({ ...input, sources });
  if (result.kind !== 'solved') throw new Error('Expected a complete solution');
  const fields = [...result.view.fields.values()];
  const supplied = fields.find(
    ({ context }) => context.dataPath === '/box/supplied',
  );
  const empty = fields.find(
    ({ context }) => context.dataPath === '/box/omitted',
  );
  expect(supplied?.value).toEqual([7]);
  expect(supplied?.isMisfit).toBeUndefined();
  expect(empty?.value).toEqual([]);
  expect(empty?.isMisfit).toBeUndefined();

  const held = solve({ ...input, sources, disableAutomaticWrites: true });
  if (held.kind !== 'solved') throw new Error('Expected a complete solution');
  expect(
    [...held.view.fields.values()].find(
      ({ context }) => context.dataPath === '/box/omitted',
    ),
  ).toMatchObject({ value: [], isMisfit: true });
});
