import type { CheckpointBranch } from '../../../../settle/solve/utils/projection/candidate/children/CheckpointBranch';
import type { CheckpointChildRange } from '../../../../settle/solve/utils/projection/candidate/rows/CheckpointRow';
import { sameCandidateDeclaration } from '../../../../settle/solve/utils/projection/candidate/rows/sameCandidateDeclaration';
import { expandDeclarationBinding } from '../../../../settle/solve/utils/selection/declarationBinding';

/** The facts CheckpointRows.record compares before keeping a row, for one side. */
export interface RowFacts {
  readonly source: unknown;
  readonly template: unknown;
  readonly entry: unknown;
  readonly ordinal: number;
  readonly publicChildren: CheckpointChildRange;
  readonly equationChildren: CheckpointChildRange;
  readonly flags: number;
  readonly alternate: number;
}

/** Decode a range into start, count and branch proof, whichever form it has. */
const decode = (range: CheckpointChildRange) => typeof range === 'number'
  ? { start: Math.floor(range / 64), count: range % 64, branch: undefined }
  : { start: range.start, count: range.count, branch: 'branch' in range ? range.branch : undefined };

const sameSet = <T>(left: ReadonlySet<T>, right: ReadonlySet<T>) =>
  left === right || (left.size === right.size && [...left].every((member) => right.has(member)));
const sameList = (left: readonly unknown[] | undefined, right: readonly unknown[] | undefined) =>
  left === right || (!!left && !!right && left.length === right.length && left.every((member) => right.includes(member)));

/** Whether two branch proofs are the same object or equal in every fact a reader uses (rule R1, Decision 1). */
const sameBranch = (left: CheckpointBranch | undefined, right: CheckpointBranch | undefined): boolean => {
  if (left === right) return true;
  if (!left || !right) return false;
  const { shape: a } = left;
  const { shape: b } = right;
  return a.template === b.template && a.isObjectBranch === b.isObjectBranch && a.isArrayBranch === b.isArrayBranch &&
    a.boundLength === b.boundLength && a.requestedLength === b.requestedLength &&
    (a.opening === b.opening || (!!a.opening && !!b.opening && Object.is(a.opening.value, b.opening.value))) &&
    left.frontier === right.frontier && left.hasTransientInputs === right.hasTransientInputs &&
    sameSet(left.ancestors, right.ancestors) && sameSet(left.replayChildren, right.replayChildren) &&
    sameList(left.requiredNames, right.requiredNames) &&
    left.layouts.length === right.layouts.length &&
    left.layouts.every((layout, index) => {
      const other = right.layouts[index];
      return layout.template === other.template && layout.isLive === other.isLive &&
        layout.declarations.length === other.declarations.length &&
        layout.declarations.every((declaration, position) => declaration === other.declarations[position] ||
          sameCandidateDeclaration(declaration, expandDeclarationBinding(other.declarations[position])));
    });
};

/** Whether two child ranges hold the same start, count and branch proof facts. */
const sameRangeContent = (left: CheckpointChildRange, right: CheckpointChildRange) => {
  const a = decode(left);
  const b = decode(right);
  return a.start === b.start && a.count === b.count && sameBranch(a.branch, b.branch);
};

/**
 * Classify a row CheckpointRows.record rewrites, for the reached-view trial's counters.
 * @param before - The previous row's compared facts
 * @param after - The current projection's facts
 * @param isBindingAndLineageEqual - Whether the bindings and the lineage compare equal, as record compares them
 * @returns `range` when every fact but a range object is equal and the ranges are equal in content; `source` when
 * every fact but the source object is equal and the sources are equal in value; otherwise undefined
 */
export function classifyRowRewrite(before: RowFacts, after: RowFacts, isBindingAndLineageEqual: boolean): 'range' | 'source' | undefined {
  if (!isBindingAndLineageEqual || before.template !== after.template || before.entry !== after.entry ||
    before.ordinal !== after.ordinal || before.flags !== after.flags || before.alternate !== after.alternate ||
    before.source === undefined || after.source === undefined) return undefined;
  const sameRanges = sameRangeContent(before.publicChildren, after.publicChildren) &&
    sameRangeContent(before.equationChildren, after.equationChildren);
  if (!sameRanges) return undefined;
  if (before.source !== after.source)
    return JSON.stringify(before.source) === JSON.stringify(after.source) ? 'source' : undefined;
  return before.publicChildren !== after.publicChildren || before.equationChildren !== after.equationChildren ? 'range' : undefined;
}
