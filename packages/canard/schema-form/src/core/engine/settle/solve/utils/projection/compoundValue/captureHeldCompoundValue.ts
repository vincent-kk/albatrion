import type { HeldCompoundValueProof } from './HeldCompoundValueProof';
import { readCompoundValuePages } from './utils/readCompoundValuePages';

/**
 * Capture authority for a held value supplied by a completed register.
 * @param value - Exact value installed by that register
 * @returns Compound content pages or an opaque reference, absent for primitive values.
 */
export function captureHeldCompoundValue(value: unknown): HeldCompoundValueProof | undefined {
  if (value === null || (typeof value !== 'object' && typeof value !== 'function')) return undefined;
  const pages = readCompoundValuePages(value);
  return pages ? { kind: 'pages', pages } : { kind: 'opaque', reference: value };
}
