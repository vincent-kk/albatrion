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
 * @returns The state-aware sequence and census of feature paths exercised before mixed draws
 */
export function generateBorrowOperations(
  part: BorrowPart, initial: Record<string, unknown>, observation: string,
  context: NonNullable<ReplayScene['context']>, mount: boolean, pick: BorrowChoice,
) {
  const load = () => {
    part.resetState?.();
    return { kind: 'load', value: {
      ...structuredClone(initial), [observation]: { ...initial[observation] as object, open: true },
    } } as const;
  };
  const operations: ReplayOperation[] = mount ? [{ kind: 'mount' }] : [];
  operations.push(load());
  const wide = part.drawn?.includes('wide siblings');
  const exercised = new Set<string>();
  // Seed 91 retained 61 frames and peaked at 3.76 GiB RSS even with the reduced nested width.
  if (!wide) {
    const pending = [...part.actions];
    while (pending.length)
      operations.push(...pending.splice(pick(pending.length), 1)[0](exercised));
  }
  const pool: BorrowPart['actions'] = [
    ...part.actions,
    () => [{ kind: 'context', value: { ...context, show: pick(2) === 0 } }],
    () => [{ kind: 'interaction', path: '/' + observation + '/tick', touched: pick(2) === 0 }],
    () => [{ kind: 'write', path: '/' + observation + '/tick', value: 1 + pick(99) }],
    () => [load()],
    () => [{ kind: 'validate' }],
  ];
  // The 4-GiB test worker can exhaust its heap at 29 replay steps on wide forms.
  const count = wide ? 3 + pick(2) : 6 + pick(4);
  for (let index = 0; index < count; index++) {
    const available = [...pool];
    while (available.length) {
      const drawn = available.splice(pick(available.length), 1)[0]();
      if (drawn.length) { operations.push(...drawn); break; }
    }
  }
  return { operations, exercisedOccurrences: exercised.size };
}
