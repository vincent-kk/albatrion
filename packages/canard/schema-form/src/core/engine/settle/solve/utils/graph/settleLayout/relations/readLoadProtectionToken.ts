import type { LoadProtection } from '../../../../../types/sourceState';

/** Equality tokens share a protection's identity without retaining its payload. */
const tokens = new WeakMap<LoadProtection, object>();

/**
 * Provide a stable identity for one immutable load protection.
 * @param load - Input shared by the load's discovery layouts
 * @returns Token that can survive the protection without keeping its sources alive
 */
export function readLoadProtectionToken(load: LoadProtection): object {
  const token = tokens.get(load);
  if (token) return token;
  const next = {};
  tokens.set(load, next);
  return next;
}
