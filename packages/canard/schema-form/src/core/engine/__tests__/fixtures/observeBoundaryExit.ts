import { readEscapedFailure } from './observeBoundaryExit/readEscapedFailure';

/** Captured synchronous control flow, including an explicitly thrown undefined. */
type BoundaryExit =
  | { readonly threw: false }
  | { readonly threw: true; readonly error: ReturnType<typeof readEscapedFailure> };

/**
 * Invoke a binding and retain synchronous transport independently of diagnostic reports.
 * @param invoke - One public call with any return value ignored.
 * @returns Tagged normal return or captured exception.
 */
export function observeBoundaryExit(invoke: () => void): BoundaryExit {
  try {
    invoke();
    return { threw: false };
  } catch (cause) {
    return { threw: true, error: readEscapedFailure(cause) };
  }
}
