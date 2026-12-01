import { expect, it } from 'vitest';

import { itemFolds } from '../../../__tests__/step-reference/itemFolds';
import { solve } from '../solve';
import { expectReferenceState } from './reference/expectReferenceState';
import { recordFirstReferenceSolves } from './reference/recordFirstReferenceSolves';

const { step } = await import('../../../__tests__/step-reference/step');

it.each([true, false])(
  'binds one supplied position to the selected type when numeric is %s',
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
          ({ path }) => path[0] === 'list' && path[1] === 0,
        );
        if (!old || old.instance === undefined)
          throw new Error('Expected a supplied position');
        const toSlot = old.slot;
        const item = actual.view.fields.get(old.instance);
        expect(item?.slot).toBe(toSlot);
        expect(item?.value).toBe(numeric ? 7 : '7');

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
        expect(creation.instance.source.nodeType).toBe(numeric ? 'number' : 'string');
        compared = true;
      },
    );
    expect(compared).toBe(true);
  },
);
