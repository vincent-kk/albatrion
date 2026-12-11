import { K_BOOLEAN, K_NUMBER, K_STRING } from '../../constants/acceptedKinds';
import { isAccepted } from './isAccepted';

const PLAIN_INTEGER = /^\s*-?\d+\s*$/;

/**
 * Read a source as one of the accepted kinds (MODEL line 138): kept as is when accepted, else converted between
 * string, number and boolean when the mask allows it.
 * @param mask - The field's accepted kinds, a bit set of the `K_*` constants.
 * @param v - The stored source.
 * @returns The accepted reading, or ⊥ (undefined) when none exists. A numeric string converts only when it parses
 *   to a finite number, and a plain integer string only when it is a safe integer.
 */
export function readAs(mask: number, v: unknown): unknown {
  if (v === undefined) return undefined;
  if (isAccepted(mask, v)) return v;
  const t = typeof v;
  if (
    (mask & K_STRING) !== 0 &&
    ((t === 'number' && Number.isFinite(v)) || t === 'boolean')
  )
    return String(v);
  if ((mask & K_NUMBER) !== 0) {
    if (t === 'boolean') return v ? 1 : 0;
    if (t === 'string') {
      let n: unknown;
      try {
        n = JSON.parse(v as string);
      } catch {
        n = undefined;
      }
      if (
        typeof n === 'number' &&
        Number.isFinite(n) &&
        (!PLAIN_INTEGER.test(v as string) || Number.isSafeInteger(n))
      )
        return n;
    }
  }
  if ((mask & K_BOOLEAN) !== 0) {
    if (v === 'true') return true;
    if (v === 'false') return false;
    if (v === 1) return true;
    if (v === 0) return false;
  }
  return undefined;
}
