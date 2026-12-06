import type { SolveTrace } from '../SolveTrace';
import { sameCoverageRegister } from './sameCoverageRegister';

/**
 * Compare the frozen repairs at selected Solve boundaries.
 * @param before - Frozen predecessor's final inputs and computation
 * @param next - Current frozen trace after the last native repair
 * @returns Addresses whose gate decision or supplied register actually changes.
 */
export function readChangedRepairPaths(before: SolveTrace, next: SolveTrace) {
  const earlierRepairs = new Map(
    before.explicitRepairs.map((repair) => [
      JSON.stringify([repair.path, repair.decision]),
      repair,
    ]),
  );
  const afterFields = new Map(
    next.occurrences.map((field) => [pathKey(field.path), field]),
  );
  const beforeFields = new Map(
    before.occurrences.map((field) => [pathKey(field.path), field]),
  );
  return next.explicitRepairs
    .filter((repair) => {
      const earlier = earlierRepairs.get(
        JSON.stringify([repair.path, repair.decision]),
      );
      if (!earlier || !Object.is(earlier.value, repair.value)) return true;
      if (repair.decision !== undefined) return false;
      const path = pathKey(repair.path);
      return !sameCoverageRegister(
        afterFields.get(path)?.computation,
        beforeFields.get(path)?.computation,
      );
    })
    .map(({ path }) => path);
}

/** @param path - Frozen data address. @returns The equivalent ordered pointer key. */
function pathKey(path: readonly (string | number)[]): string {
  return JSON.stringify(path.map(String));
}
