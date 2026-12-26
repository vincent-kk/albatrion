import { createHash } from 'node:crypto';
import { expect } from 'vitest';

import { encodePinnedValue } from './encodePinnedValue';
import { probePinnedHistory } from './probePinnedHistory';

/** Canonical JSON size above which a pinned history is kept as its digest and three probes instead of its text. */
const PINNED_TEXT_LIMIT = 4 * 1024;

/**
 * Pin readings that the model's reference does not publish as a snapshot of the present engine.
 * A pinned value is weaker than a comparison with the reference: it records what the engine gives now, so a change
 * fails the test without saying which value is right. A history whose canonical JSON exceeds 4 KiB is pinned by its
 * length and SHA-256 digest together with three short literal probes (entry counts, the first named field and the
 * final entry), which still fails on any change, tells where a failure starts, and keeps the snapshot file small.
 * @param readings - Plain observation data; errors, maps, sets and non-finite numbers are encoded explicitly
 */
export function pinPresentReadings(readings: unknown): void {
  const text = JSON.stringify(readings, encodePinnedValue) ?? '[undefined]';
  if (text.length <= PINNED_TEXT_LIMIT) {
    expect(readings).toMatchSnapshot();
    return;
  }
  expect({
    probes: probePinnedHistory(readings),
    digest: {
      length: text.length,
      sha256: createHash('sha256').update(text).digest('hex'),
    },
  }).toMatchSnapshot();
}
