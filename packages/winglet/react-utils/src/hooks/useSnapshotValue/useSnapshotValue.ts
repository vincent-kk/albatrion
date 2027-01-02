import { useMemo, useRef, type RefObject } from 'react';

import { equals } from '@winglet/common-utils/object';

import { useCommittedReference } from '../useCommittedReference';

import type { SnapshotComparator } from './types/snapshotComparison';
import { SnapshotCommit } from './utils/SnapshotCommit';

/**
 * Compare a render candidate with the committed snapshot and publish it at commit.
 * @param reference - Stable public storage for the committed snapshot.
 * @param input - The current render's candidate.
 * @param omit - Keys captured when the first comparison commits.
 * @param comparator - Pure comparison captured with the keys. Defaults to `equals`.
 * @returns The snapshot for this render, which may be a changed candidate awaiting commit.
 */
export function useSnapshotValue<Input extends object | undefined>(
  reference: RefObject<Input>,
  input: Input,
  omit?: Set<keyof Input> | Array<keyof Input>,
  comparator?: SnapshotComparator<Input>,
): Input {
  const holder = useRef<SnapshotCommit<Input> | null>(null);
  if (holder.current === null)
    holder.current = new SnapshotCommit(reference, input);
  const commit = holder.current;
  const isComparisonCaptured = commit.current.comparison !== null;
  const pendingOmit = isComparisonCaptured ? undefined : omit;
  const pendingComparator = isComparisonCaptured ? undefined : comparator;

  const next = useMemo(() => {
    const previous = commit.current;
    const current = reference.current;
    if (input === current) return previous;

    const comparison = previous.comparison ?? {
      omit:
        pendingOmit === undefined || pendingOmit instanceof Set
          ? pendingOmit
          : new Set(pendingOmit),
      comparator: pendingComparator ?? equals,
    };
    const { comparator: compare, omit: keys } = comparison;
    const value = compare(current, input, keys) ? current : input;
    return value === previous.value && comparison === previous.comparison
      ? previous
      : { value, comparison };
  }, [input, reference, commit, pendingOmit, pendingComparator]);

  useCommittedReference(commit, next);
  return next.value;
}
