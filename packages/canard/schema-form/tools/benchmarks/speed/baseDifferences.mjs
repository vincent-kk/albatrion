import { isDeepStrictEqual } from 'node:util';

/** Recognize only the pinned base differences reproduced by checkBaseDifferences.mjs. */
export function reviewedBaseDifference(id, probe) {
  if (probe.status !== 'invalid') return false;
  const { observed, expected, phase, code, reason } = probe;
  if (id === 'strategy-switch')
    return phase === 'load' &&
      code === 'JSON_SCHEMA_ERROR.TERMINAL_STRATEGY_MISMATCH' &&
      reason.includes('TERMINAL_STRATEGY_MISMATCH at #/allOf/0/properties/details');
  if (code !== 'ERR_ASSERTION' || !observed || !expected) return false;
  if (id === 'inject-gated' && phase === 'observation')
    return !Object.hasOwn(observed, 'receipt') &&
      isDeepStrictEqual({ ...observed, receipt: 'SKU' }, expected);
  if (id !== 'object-write' || phase !== 'prepare') return false;
  const fields = Object.keys(expected).filter((name) => /^v\d+$/.test(name));
  const reference = { ...observed };
  for (const name of fields) {
    if (observed[name] !== 1 || expected[name] !== 2) return false;
    reference[name] = 2;
  }
  return fields.length > 0 && isDeepStrictEqual(reference, expected);
}
