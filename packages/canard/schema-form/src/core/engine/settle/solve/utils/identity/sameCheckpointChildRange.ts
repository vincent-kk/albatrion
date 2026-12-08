import type { CheckpointChildRange } from '../projection/candidate/rows/CheckpointRow';
import { sameCheckpointBranch } from './utils/sameCheckpointBranch';

/**
 * Read the start, count and branch proof of a range in any of its three forms.
 * @param range - A number (start * 64 + count), an object with start and count, or one with a branch proof too
 * @returns Its start, count and branch proof, the proof absent for the first two forms
 */
function readRange(range: CheckpointChildRange) {
  return typeof range === 'number'
    ? { start: Math.floor(range / 64), count: range % 64, branch: undefined }
    : { start: range.start, count: range.count, branch: 'branch' in range ? range.branch : undefined };
}

/**
 * Rule R1: the row comparison tests a child range by content: the same start, the same count, and a branch proof that
 * is the same object or equal in its facts. The two ranges are different objects for a container whose proof the
 * projection rebuilt, so the comparison costs no more than that rebuild.
 * @param before - The stored row's range
 * @param after - The range the current projection recorded
 * @returns Whether the row may be kept for this range
 */
export function sameCheckpointChildRange(before: CheckpointChildRange, after: CheckpointChildRange): boolean {
  if (before === after) return true;
  const a = readRange(before);
  const b = readRange(after);
  if (a.start !== b.start || a.count !== b.count) return false;
  if (!a.branch || !b.branch) return a.branch === b.branch;
  return sameCheckpointBranch(a.branch, b.branch);
}
