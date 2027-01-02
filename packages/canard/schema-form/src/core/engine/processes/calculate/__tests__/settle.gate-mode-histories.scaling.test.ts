import { describe, it } from 'vitest';

import { gateHistoryCases } from './fixtures/gateHistoryCases';
import { runOnStepReference } from './fixtures/runOnStepReference';
import { runGateHistory } from './helpers/runGateHistory';
import { conditional } from './fixtures/settle.gate-mode-histories.setup';

describe('gate modes and arrangements settle as the reference does', () => {
  it.each([
    gateHistoryCases[0],
    gateHistoryCases[1],
    gateHistoryCases[2],
    gateHistoryCases[3],
    gateHistoryCases[4],
    gateHistoryCases[5],
    gateHistoryCases[6],
    gateHistoryCases[7],
    gateHistoryCases[8],
    gateHistoryCases[9],
    gateHistoryCases[10],
    gateHistoryCases[11],
    gateHistoryCases[12],
    gateHistoryCases[13],
    gateHistoryCases[14],
  ].filter((fixture) => fixture.name.startsWith('S1 shared key, K=1')))('$name', (fixture) => {
    runOnStepReference(
      fixture.schema,
      () => runGateHistory(fixture),
      conditional,
    );
  });
});
