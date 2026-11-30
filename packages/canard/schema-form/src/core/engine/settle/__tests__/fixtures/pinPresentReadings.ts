import { createHash } from 'node:crypto';
import { expect } from 'vitest';

/** Serialized size above which a pinned history is kept as its digest instead of its text. */
const PINNED_TEXT_LIMIT = 64 * 1024;

/**
 * Pin readings that the model's reference does not publish as a snapshot of the present engine.
 * A pinned value is weaker than a comparison with the reference: it records what the engine gives now, so a change
 * fails the test without saying which value is right. A history whose text exceeds 64 KiB is pinned by its length
 * and SHA-256 digest, which still fails on any change but keeps the snapshot file reviewable.
 * @param readings - Plain observation data; errors, maps, sets and non-finite numbers are encoded explicitly
 */
export function pinPresentReadings(readings: unknown): void {
  const text = JSON.stringify(readings, encode, 1);
  expect(
    text.length <= PINNED_TEXT_LIMIT
      ? readings
      : {
          length: text.length,
          sha256: createHash('sha256').update(text).digest('hex'),
        },
  ).toMatchSnapshot();
}

/**
 * Encode values JSON drops or merges so that the digest distinguishes them.
 * @param _key - Property name, unused
 * @param value - Value to encode
 * @returns A JSON-safe stand-in that keeps the distinction
 */
function encode(_key: string, value: unknown): unknown {
  if (value === undefined) return '[undefined]';
  if (typeof value === 'number' && !Number.isFinite(value)) return `[${value}]`;
  if (Object.is(value, -0)) return '[-0]';
  if (typeof value === 'function' || typeof value === 'symbol')
    return `[${typeof value}]`;
  if (value instanceof Error)
    return {
      error: value.name,
      message: value.message,
      code: Reflect.get(value, 'code'),
    };
  if (value instanceof Map) return { map: [...value] };
  if (value instanceof Set) return { set: [...value] };
  return value;
}
