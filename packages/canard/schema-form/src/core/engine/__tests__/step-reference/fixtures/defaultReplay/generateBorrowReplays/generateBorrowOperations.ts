import type { ReplayOperation, ReplayScene } from '../types';
import type { BorrowChoice, BorrowPart } from './composition';

/**
 * Draw mixed operations from currently available location actions.
 * @param part - Generated tree with its live-target action choices
 * @param initial - Reload snapshot including the observation holder
 * @param observation - Authored key of the judge's observation holder
 * @param context - Initial caller context including authored functions
 * @param mount - Whether replay starts unmounted
 * @param pick - Shared bounded sampler
 * @returns The state-aware replay sequence
 */
export function generateBorrowOperations(
  part: BorrowPart, initial: Record<string, unknown>, observation: string,
  context: NonNullable<ReplayScene['context']>, mount: boolean, pick: BorrowChoice,
): ReplayOperation[] {
  const load = () => {
    part.resetState?.();
    return { kind: 'load', value: {
      ...structuredClone(initial), [observation]: { ...initial[observation] as object, open: true },
    } } as const;
  };
  const operations: ReplayOperation[] = mount ? [{ kind: 'mount' }] : [];
  operations.push(load());
  const pool: BorrowPart['actions'] = [
    ...part.actions,
    () => [{ kind: 'context', value: { ...context, show: pick(2) === 0 } }],
    () => [{ kind: 'interaction', path: '/' + observation + '/tick', touched: pick(2) === 0 }],
    () => [{ kind: 'write', path: '/' + observation + '/tick', value: 1 + pick(99) }],
    () => [load()],
    () => [{ kind: 'validate' }],
  ];
  // Round 3 wide traces exhausted a 4-GiB heap with 29 operations. Limit unrelated work on those forms.
  const count = part.drawn?.includes('wide siblings') ? 3 + pick(2) : 6 + pick(4);
  for (let index = 0; index < count; index++) {
    const available = [...pool];
    while (available.length) {
      const drawn = available.splice(pick(available.length), 1)[0]();
      if (drawn.length) { operations.push(...drawn); break; }
    }
  }
  return operations;
}
