import { describe, expect, it } from 'vitest';

import { gateHistoryCases } from './fixtures/gateHistoryCases';
import { runGateSelectionCase } from './helpers/runGateSelectionCase';

describe('positively dependent gate declarations', () => {
  it('S3 fixed-start closes both positively dependent declarations', () => {
    const fixture = gateHistoryCases.find((item) =>
      item.name.startsWith('S3 fixed'),
    )!;
    const values: unknown[] = [];
    runGateSelectionCase(fixture, (root) => {
      values.push(root.__outputValue__);
    });
    expect(values[0]).toEqual({ mode: 'x', akey: true, bkey: true });
    expect(values[1]).toEqual({ mode: 'y' });
  });
});
