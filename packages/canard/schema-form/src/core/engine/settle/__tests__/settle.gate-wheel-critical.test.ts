import { describe, expect, it } from 'vitest';

import { engineModes } from '../../__tests__/fixtures/engineModes';
import { gateWheelCases } from './fixtures/gateWheelCases';
import { runGateSelectionCase } from './helpers/runGateSelectionCase';

describe('gate-wheel input evidence at critical wheels', () => {
  it('S3 fixed-start closes both positively dependent declarations', () => {
    const fixture = gateWheelCases.find((item) =>
      item.name.startsWith('S3 fixed'),
    )!;
    const previousMode = engineModes.gateWheel;
    const values: unknown[] = [];
    try {
      runGateSelectionCase(
        fixture,
        () => {
          engineModes.setMode('gateWheel', 'skip');
        },
        (root) => {
          values.push(root.__outputValue__);
        },
      );
      expect(values[0]).toEqual({ mode: 'x', akey: true, bkey: true });
      expect(values[1]).toEqual({ mode: 'y' });
    } finally {
      engineModes.setMode('gateWheel', previousMode);
    }
  });
});
