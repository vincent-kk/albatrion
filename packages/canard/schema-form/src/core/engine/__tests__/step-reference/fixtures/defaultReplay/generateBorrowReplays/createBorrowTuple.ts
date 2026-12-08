import type { ReplayOperation } from '../types';
import { createBorrowArrayActions } from './createBorrowArrayActions';
import type { BorrowChoice, BorrowPart } from './composition';

/**
 * Draw a tuple's prefix, untemplated tail and the ordinal a sibling flag reads.
 * @param path - Address of the tuple's parent
 * @param pick - Replay-local bounded sampler
 * @returns A tuple, its observed reader and state-aware array edits
 */
export function createBorrowTuple(path: string, pick: BorrowChoice): BorrowPart {
  const checks = ['visible', 'readOnly', 'disabled', 'active'] as const;
  const check = checks[pick(checks.length)];
  const prefix = pick(3);
  const tail = pick(4);
  const target = pick(prefix + Math.max(1, tail));
  const initial = Array.from({ length: prefix + tail }, () => pick(2) ? 'stop' : 'go');
  const tuple = path + '/tuple';
  const nextValue = () => pick(2) ? 'go' : 'stop';
  const array = createBorrowArrayActions(tuple, initial.length, nextValue, pick, prefix);
  // MODEL Templates permits authored prefixes and an opaque tail.
  return {
    schema: { type: 'object', properties: {
      tuple: { type: 'array', ...(prefix && { prefixItems: Array.from({ length: prefix }, () => ({ type: 'string' as const })) }) },
      witness: { type: 'string', controls: { [check]: `../tuple/${target} === "go"` } },
    } },
    value: { tuple: initial, witness: 'label' },
    features: ['tuple extra items', 'indexed conditions'],
    observePaths: [path + '/witness'],
    actions: [
      array.edit, array.move, array.clear,
      () => prefix ? [{ kind: 'update', path: tuple, index: pick(prefix), value: nextValue() }] : [],
      (): readonly ReplayOperation[] => { array.reset(); return [{ kind: 'reset', path: tuple }]; },
    ],
    resetState: array.reset,
  };
}
