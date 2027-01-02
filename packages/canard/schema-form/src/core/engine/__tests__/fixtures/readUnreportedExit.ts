import type { observeBoundaryExit } from './observeBoundaryExit';

/** Normalized transport captured by the engine at a synchronous boundary. */
type BoundaryExit = ReturnType<typeof observeBoundaryExit>;

/** An exception retained by a boundary, including any nested exceptions. */
type EscapedFailure = Extract<BoundaryExit, { threw: true }>['error'];

/**
 * Read an exception that the boundary's error reports do not account for.
 * @param exit - Synchronous transport for the completed boundary.
 * @param diagnostics - Error-level reports from that same boundary.
 * @returns The full exception when no report exists or a component has no code.
 */
export function readUnreportedExit(
  exit: BoundaryExit,
  diagnostics: readonly unknown[],
) {
  if (exit.threw && (diagnostics.length === 0 || !hasCodes(exit.error)))
    return exit;
  return undefined;
}

/** Check that an exception and all of its components carry domain codes. */
function hasCodes(error: EscapedFailure): boolean {
  return 'code' in error && (error.errors?.every(hasCodes) ?? true);
}
