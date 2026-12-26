import { describe, expect, it } from 'vitest';

import { gateHistoryCases } from './fixtures/gateHistoryCases';
import { runGateHistory } from './helpers/runGateHistory';

describe('positively dependent gate declarations', () => {
  it('S3 keeps both positively dependent declarations that hold each other open', () => {
    const fixture = gateHistoryCases.find((item) =>
      item.name.startsWith('S3 fixed'),
    )!;
    const values: unknown[] = [];
    runGateHistory(fixture, (root) => {
      values.push(root.__outputValue__);
    });
    expect(values[0]).toEqual({ mode: 'x', akey: true, bkey: true });
    expect(values[1]).toEqual({ mode: 'y', akey: true, bkey: true });
  });
});
