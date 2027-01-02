/**
 * Tell an error the form means to throw from one that a defect throws. The first has a code, and so has each error it bundles.
 * @param error - What was thrown.
 */
export function isNamedError(error: unknown): boolean {
  const { code, details } = error as {
    code?: string;
    details?: { errors?: readonly unknown[] };
  };
  return code !== undefined && (details?.errors ?? []).every(isBundled);
}

/** A bundle can hold the issues of a validator beside errors; those are data and have no code. */
const isBundled = (error: unknown): boolean =>
  !(error instanceof Error) || isNamedError(error);
