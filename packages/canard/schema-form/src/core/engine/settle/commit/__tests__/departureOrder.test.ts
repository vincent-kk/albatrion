import { afterEach, expect, it, vi } from 'vitest';

import { blueprint } from '../../../blueprint';
import { operationInput } from '../../__tests__/fixtures/operationInput';
import { operation as settle } from '../../operation/operation';
import { createSettlementState } from '../../operation/utils/state/createSettlementState';
import type { CommitInput, CommitSourceEdit } from '../../types/commit';
import * as planning from '../utils/sources/planSourceEdits';

afterEach(() => vi.restoreAllMocks());

/**
 * Reverse the insertion order of a map without changing its entries.
 * @param map - Map whose iteration order is an accident of construction
 * @returns A map with the same entries inserted last first
 */
const reversed = <Key, Value>(map: ReadonlyMap<Key, Value>): Map<Key, Value> =>
  new Map([...map].reverse());

/**
 * Index planned edits by the slot each one replaces.
 * @param edits - Edits returned by one planning call
 * @returns The edits keyed by slot
 */
const bySlot = (edits: readonly CommitSourceEdit[]) =>
  new Map(edits.map((edit) => [edit.source.slot, edit]));

// filid:contract commit-departure-order
it('plans the same departure edits for every insertion order of the baseline and the store', () => {
  const schema = {
    type: 'object',
    properties: {
      open: { type: 'boolean' },
      box: {
        type: 'object',
        controls: { active: '../open', inactiveValue: { a: 'box-a' } },
        properties: {
          a: { type: 'string' },
          b: { type: 'string', controls: { inactiveValue: 'own-b' } },
        },
      },
      side: {
        type: 'object',
        controls: { active: '../open', unsetOnInactive: true },
        properties: { c: { type: 'string', controls: { inactiveValue: 'c' } } },
      },
    },
  };
  const state = createSettlementState(blueprint(schema), {
    disableAutomaticWrites: false,
    unsetOnInactive: false,
  });
  settle(
    state,
    operationInput({
      kind: 'load',
      value: { open: true, box: { a: 'a', b: 'b' }, side: { c: 'x' } },
    }),
  );
  const plan = planning.planSourceEdits;
  const permutedPlans: Map<string, CommitSourceEdit>[] = [];
  let expected: Map<string, CommitSourceEdit> | undefined;
  vi.spyOn(planning, 'planSourceEdits').mockImplementation(
    (input: Extract<CommitInput, { kind: 'solved' }>, evaluations) => {
      const fields = reversed(input.baseline.fields);
      const sources = reversed(input.sources);
      for (const permuted of [
        { ...input, baseline: { ...input.baseline, fields } },
        { ...input, sources },
        { ...input, baseline: { ...input.baseline, fields }, sources },
      ])
        permutedPlans.push(bySlot(plan(permuted, evaluations)));
      const edits = plan(input, evaluations);
      expected = bySlot(edits);
      return edits;
    },
  );
  settle(state, operationInput({ path: '/open', value: false }));
  expect(expected?.size).toBeGreaterThan(2);
  expect(permutedPlans).toHaveLength(3);
  for (const permuted of permutedPlans) expect(permuted).toEqual(expected);
});
