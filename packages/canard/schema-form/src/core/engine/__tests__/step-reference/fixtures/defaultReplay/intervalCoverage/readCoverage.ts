import type { SolveTrace } from './SolveTrace';
import { mismatchedBorrowedGeometry } from './mismatchedBorrowedGeometry';
import { sameCoverageData } from './sameCoverageData';
import { readChangedRepairPaths } from './utils/readChangedRepairPaths';
import { sameCoverageRegister } from './utils/sameCoverageRegister';

/**
 * Locate unchanged rooted child intervals without consulting product eligibility.
 * @param reference - All frozen visits, including unallocated occurrences
 * @param product - Publication coordinates reported by the product
 * @returns Counts of opportunity intervals, exact matches and uncovered classes.
 */
export function readCoverage(reference: SolveTrace[], product: SolveTrace[]) {
  if (reference.length !== product.length)
    throw new Error(
      `Coverage Solve mismatch: ${reference.length} frozen, ${product.length} product`,
    );
  let opportunities = 0;
  let matched = 0;
  let mismatchedSpans = 0;
  const details = [];
  for (const [index, next] of reference.entries()) {
    const observed = product[index];
    const before =
      next.before === undefined ? undefined : reference[next.before];
    if (!before || !next.completes || !before.completes) {
      mismatchedSpans += observed.spans.length;
      continue;
    }
    mismatchedSpans += mismatchedBorrowedGeometry(before, next, observed.spans);
    const oldEnds = subtreeEnds(before);
    const newEnds = subtreeEnds(next);
    const starts = new Map(
      before.occurrences.map(({ slot, path, template }, at) => [
        JSON.stringify([slot, path, template]),
        at,
      ]),
    );
    const reached = [
      ...next.paths,
      ...next.effects,
      ...readChangedRepairPaths(before, next),
      ...next.syntheticBindings,
    ];
    for (const trace of [next, before])
      for (const { slot, path } of trace.occurrences)
        if (next.edits.has(slot)) reached.push(path);
    for (let position = 1; position < next.occurrences.length; position++) {
      const first = next.occurrences[position];
      const at = starts.get(
        JSON.stringify([first.slot, first.path, first.template]),
      );
      if (at === undefined) continue;
      const end = newEnds[position];
      const oldEnd = oldEnds[at];
      if (
        oldEnd - at !== end - position ||
        reached.some(
          (path) => isPrefix(path, first.path) || isPrefix(first.path, path),
        )
      )
        continue;
      const row = before.occurrences[at];
      const now = next.occurrences.slice(position, end);
      const unchanged = now.every((field, offset) => {
        const prior = before.occurrences[at + offset];
        return (
          !field.allocates &&
          (field.live || field.provisional === prior.provisional) &&
          field.slot === prior.slot &&
          field.template === prior.template &&
          field.live === prior.live &&
          sameCoverageRegister(field.computation, prior.computation) &&
          field.source === prior.source &&
          field.storage === prior.storage &&
          field.entry === prior.entry &&
          field.effective === prior.effective &&
          field.required === prior.required &&
          field.branch === prior.branch &&
          sameCoverageData(
            field.reading?.activeGatedBranches,
            prior.reading?.activeGatedBranches,
          ) &&
          sameCoverageData(field.reading?.settings, prior.reading?.settings) &&
          sameCoverageData(field.raw, prior.raw) &&
          sameCoverageData(field.held, prior.held) &&
          field.instance === prior.instance &&
          sameCoverageData(
            field.reading?.selectedDeclarationIds,
            prior.reading?.selectedDeclarationIds,
          ) &&
          field.reading?.strategy === prior.reading?.strategy &&
          sameCoverageData(field.reading?.value, prior.reading?.value) &&
          sameCoverageData(field.reading?.output, prior.reading?.output)
        );
      });
      if (!unchanged) continue;
      const oldPositions = before.occurrences
        .slice(at, oldEnd)
        .flatMap(({ livePosition }) =>
          livePosition === undefined ? [] : [livePosition],
        );
      const livePositions = now.flatMap(({ livePosition }) =>
        livePosition === undefined ? [] : [livePosition],
      );
      const firstOldLive = oldPositions[0] ?? row.priorLiveStart;
      const firstLive = livePositions[0] ?? first.priorLiveStart;
      const oldLiveEnd = firstOldLive + oldPositions.length;
      if (
        oldPositions.length !== livePositions.length ||
        oldPositions.some((value, offset) => value !== firstOldLive + offset) ||
        livePositions.some((value, offset) => value !== firstLive + offset)
      )
        continue;
      opportunities++;
      const found = observed.spans.some(
        ([from, until, live, pastLive, to, pastTo, start]) =>
          from <= at &&
          until >= oldEnd &&
          to <= position &&
          pastTo >= end &&
          position - to === at - from &&
          (oldPositions.length === 0 ||
            (live <= firstOldLive &&
              pastLive >= oldLiveEnd &&
              firstLive - start === firstOldLive - live)),
      );
      if (found) matched++;
      else if (details.length < 30)
        details.push({
          solve: index,
          path: first.path,
          expected: [
            at,
            oldEnd,
            firstOldLive,
            oldLiveEnd,
            position,
            end,
            firstLive,
          ],
          actual: observed.spans,
        });
      position = end - 1;
    }
  }
  return {
    solves: product.length,
    opportunities,
    matched,
    mismatchedSpans,
    details,
  };
}

/** @param trace - Frozen preorder. @returns Exclusive subtree ends in that preorder. */
function subtreeEnds(trace: SolveTrace): number[] {
  const ends = trace.occurrences.map((_, index) => index + 1);
  for (let index = ends.length - 1; index >= 0; index--) {
    const { parent } = trace.occurrences[index];
    if (parent !== undefined)
      ends[parent] = Math.max(ends[parent], ends[index]);
  }
  return ends;
}

/** @param first - Candidate ancestor. @param next - Other address. @returns Prefix membership. */
function isPrefix(
  first: readonly (string | number)[],
  next: readonly (string | number)[],
): boolean {
  return (
    first.length <= next.length &&
    first.every((token, index) => String(token) === String(next[index]))
  );
}
