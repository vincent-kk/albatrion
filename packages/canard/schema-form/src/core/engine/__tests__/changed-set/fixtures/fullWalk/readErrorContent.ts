/**
 * An error read as plain data, since the frozen walk owns its error class. The cause an authored
 * expression threw is read as name and message: each call throws a new error whose stack differs,
 * which says nothing about the walk.
 * @param error - A reported error, or anything else
 * @returns Name, message, code and details of an error; any other value unchanged
 */
export function readErrorContent(error: unknown): unknown {
  if (!(error instanceof Error)) return error;
  const details: unknown = Reflect.get(error, 'details');
  const cause: unknown = details && Reflect.get(Object(details), 'cause');
  return {
    name: error.name,
    message: error.message,
    code: Reflect.get(error, 'code'),
    details: cause instanceof Error
      ? { ...Object(details), cause: { name: cause.name, message: cause.message } }
      : details,
  };
}
