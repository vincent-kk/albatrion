import { expect, it } from 'vitest';

import { itemFolds } from '../../../__tests__/step-reference/itemFolds';
import { getItemEntries } from '../../../blueprint';
import { solve } from '../solve';
import { expectReferenceState } from './reference/expectReferenceState';
import { recordFirstReferenceSolves } from './reference/recordFirstReferenceSolves';

const { step } = await import('../../../__tests__/step-reference/step');

it.each([true, false])(
  'reports the slot adopting a supplied item when numeric is %s',
  (numeric) => {
    let compared = false;
    recordFirstReferenceSolves(
      () =>
        step(itemFolds, undefined, {
          kind: 'load',
          value: { numeric, list: ['7'] },
        }),
      (incoming, facts) => {
        const { input, actual } = expectReferenceState(
          itemFolds,
          incoming,
          facts,
          'unbound item source',
        );
        if (actual.kind !== 'solved') throw new Error('Expected solution');
        const old = [...input.sources.values()].find(
          (source) => source.unboundItem,
        );
        const list = input.blueprint.root.childEntries.find(
          ({ name }) => name === 'list',
        )?.node;
        if (!old || !list || old.instance === undefined)
          throw new Error('Expected a preallocated unbound position');
        const listSlot = input.resolveSourceSlot(['list'], list.id, 'root');
        const candidates = getItemEntries(list, 0).map(({ node }) =>
          input.resolveSourceSlot(['list', 0], node.id, listSlot),
        );
        const toSlot = numeric
          ? candidates.find((slot) => slot !== old.slot)
          : old.slot;
        expect(toSlot).toBeDefined();
        expect(
          actual.lineageAdvances.filter(({ kind }) => kind === 'bound'),
        ).toEqual([
          { kind: 'bound', fromSlot: old.slot, toSlot, instance: old.instance },
        ]);

        const sources = new Map(input.sources);
        sources.set(old.slot, { ...old, instance: undefined });
        const allocated = solve({ ...input, sources });
        if (allocated.kind !== 'solved') throw new Error('Expected solution');
        const creation = allocated.lineageAdvances.find(
          (advance) =>
            advance.kind === 'created' &&
            advance.instance.source.slot === toSlot,
        );
        if (creation?.kind !== 'created')
          throw new Error('Expected a newly allocated position');
        expect(allocated.lineageAdvances).toContainEqual({
          kind: 'bound',
          fromSlot: old.slot,
          toSlot,
          instance: creation.instance.source.instance,
        });
        compared = true;
      },
    );
    expect(compared).toBe(true);
  },
);
