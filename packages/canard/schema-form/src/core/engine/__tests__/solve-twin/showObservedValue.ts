import { ABSENT } from './compareSolveObservations';

/** Longest text a log record keeps of one value. */
const MAX_LENGTH = 600;

/**
 * Render an observed value for a log line: JSON with `undefined`, signed zero, non-finite numbers,
 * functions, maps and sets spelled out, a repeated reference shown once, and long text cut.
 * @param value - Observed value, or `ABSENT` when the Solve does not observe the fact
 * @returns Text no longer than `MAX_LENGTH` plus a marker of the cut
 */
export function showObservedValue(value: unknown): string {
  if (value === ABSENT) return '(absent)';
  const seen = new WeakSet<object>();
  let text: string;
  try {
    text = JSON.stringify(value, (_key, member: unknown) => {
      if (member === undefined) return '(undefined)';
      if (typeof member === 'number' && (Object.is(member, -0) || !Number.isFinite(member)))
        return `(number ${Object.is(member, -0) ? '-0' : String(member)})`;
      if (typeof member === 'function') return `(function ${member.name})`;
      if (typeof member === 'bigint' || typeof member === 'symbol') return `(${String(member)})`;
      if (typeof member !== 'object' || member === null) return member;
      if (seen.has(member)) return '(repeated reference)';
      seen.add(member);
      if (member instanceof Map) return { '(map)': [...member] };
      if (member instanceof Set) return { '(set)': [...member] };
      return member;
    });
  } catch (error) {
    text = `(unprintable: ${String(error)})`;
  }
  return text.length > MAX_LENGTH ? `${text.slice(0, MAX_LENGTH)}...(${text.length} chars)` : text;
}
