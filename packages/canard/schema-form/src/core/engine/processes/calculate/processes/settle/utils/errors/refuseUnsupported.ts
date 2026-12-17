/**
 * Refuse a request the engine does not support.
 * @param message - What is unsupported, appended after the `unsupported: ` prefix.
 * @throws Error `unsupported: <message>`, always.
 */
export function refuseUnsupported(message: string): never {
  throw new Error(`unsupported: ${message}`);
}
