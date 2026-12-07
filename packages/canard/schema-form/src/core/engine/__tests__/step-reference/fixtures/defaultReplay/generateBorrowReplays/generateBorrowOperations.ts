import type { ReplayOperation, ReplayScene } from '../types';
import type { BorrowChoice, BorrowPart } from './composition';

/**
 * Draw operations from the actions of the composed tree and its stable siblings.
 * @param part - Generated descendants and their live-target actions
 * @param initial - Reload snapshot including the editable rows
 * @param context - Initial caller context including authored functions
 * @param mount - Whether replay starts unmounted
 * @param pick - Replay-local bounded sampler
 * @param focusedActions - Optional focus for forms with several wide sibling spans
 * @returns Root-relative operations with list positions valid at the moment of use
 */
export function generateBorrowOperations(
  part: BorrowPart, initial: { rows: { n: number }[]; open: boolean }, context: NonNullable<ReplayScene['context']>, mount: boolean, pick: BorrowChoice,
  focusedActions?: BorrowPart['actions'],
): ReplayOperation[] {
  let length = initial.rows.length;
  let opening = true;
  let shown = true;
  const operations: ReplayOperation[] = [];
  if (mount) operations.push({ kind: 'mount' });
  const tick = () => ({ kind: 'write', path: '/tick', value: 1 + pick(99) } as const);
  // openingCoverageReplayScenes keeps sibling intervals across a terminal opening and later writes.
  operations.push(tick(), part.features.includes('parent opens boxes')
    ? { kind: 'load', value: { ...structuredClone(initial), open: true } }
    : { kind: 'write', path: '/open', value: true });
  const actions = [
    () => [tick()],
    () => {
      opening = !opening;
      return [{ kind: 'write', path: '/open', value: opening }] as const;
    },
    () => opening
      ? [{ kind: 'write', path: '/opening/raw', value: 1 + pick(99) }] as const
      : [{ kind: 'write', path: '/opening', value: { raw: 1 + pick(99) } }] as const,
    () => {
      shown = !shown;
      return [{ kind: 'context', value: { ...context, show: shown } }] as const;
    },
    () => [{ kind: 'interaction', path: pick(2) ? '/tick' : '/rows', touched: pick(2) === 0 }] as const,
    () => {
      const index = pick(length + 1);
      length++;
      return [{ kind: 'insert', path: '/rows', index, value: { n: 1 + pick(99) } }] as const;
    },
    () => [{ kind: 'write', path: '/rows/' + pick(length) + '/n', value: -1 - pick(99) }] as const,
    () => {
      if (length < 2) return [tick()];
      const index = pick(length);
      length--;
      return [{ kind: 'remove', path: '/rows', index }] as const;
    },
    () => {
      if (length < 2) return [tick()];
      const from = pick(length);
      return [{ kind: 'move', path: '/rows', from, to: (from + 1 + pick(length - 1)) % length }] as const;
    },
    () => {
      const path = pick(2) ? '/rows' : '/tick';
      if (path === '/rows') length = initial.rows.length;
      return [{ kind: 'reset', path }] as const;
    },
    () => {
      opening = false;
      length = initial.rows.length;
      return [{ kind: 'load', value: structuredClone(initial) }] as const;
    },
  ];
  // Exercise each composed mechanism once, then mix additional state-valid actions.
  const pending = [...focusedActions ?? part.actions];
  while (pending.length) operations.push(...pending.splice(pick(pending.length), 1)[0]());
  for (let index = 0, count = focusedActions ? 3 : 4 + pick(3); index < count; index++)
    operations.push(...actions[pick(actions.length)]());
  return operations;
}
