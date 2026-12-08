// Frozen for judge W from src/core/engine/settle/utils/loadProtection/suppliedRecursiveDepth.ts at 544b08ba1.
/** Maximum depth reached by supplied recursive input; the reaction budget is independent. */
export const SUPPLIED_RECURSIVE_DEPTH = 512;

/**
 * Check whether input traversal and field discovery admit the same address depth.
 * @param depth - Absolute number of address segments below the root
 * @returns Whether the recursive shape can hold a field at that depth
 */
export function isSuppliedDepthAdmitted(depth: number): boolean {
  return depth <= SUPPLIED_RECURSIVE_DEPTH;
}
