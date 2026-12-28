import { describe, expect, it } from 'vitest';

import { ajvConditionProvider } from '../../../__tests__/step-reference/ajvConditionProvider';
import type { GateEntryHistoryCase } from './fixtures/gateHistoryCases';
import { gateSelectionCases } from './fixtures/gateSelectionCases';
import { gateTableCases } from './fixtures/gateTableCases';
import { runOnStepReference } from './fixtures/runOnStepReference';
import { runOnWaveReference } from './fixtures/runOnWaveReference';
import { runGateHistory } from './helpers/runGateHistory';

/** One observation of `runGateHistory`, read only for its failure and its root's stored values. */
type Observation = {
  failure: unknown;
  nodes: { path: string; storedValue: unknown }[];
};

/**
 * Histories whose gate reads the context function the runner sets on the runtime by hand; the reference never receives
 * that context, so they run on the engine alone.
 */
const handSetContextCases = [
  'pending throwing exit followed by derived discriminator transition',
  'unrecognized loose equality, context, dynamic calls and literal dependency text',
];

/**
 * Histories that write names of a branch that does not apply, or keep a source while its type changes. Such a name is an
 * undeclared key and such a source stays, which only the wave reference knows.
 */
const DECIDED_BY_WAVES = [
  'converging revival preserves pb ident',
  'same-name different-kind entries and ',
  'array-item oneOf with independent occ',
  'root measurement oneOf-5, first write',
  'root measurement oneOf-8, first write',
];

/** Histories in which a rule and the branch or the formula it feeds undo each other. The form keeps what it had. */
const NEVER_SETTLES = ['revival p', 'budget overflow'];

/**
 * Replay a gate history on the reference.
 * @param fixture - Schema, input and writes of the history
 * @returns The observations of the run
 */
const replayOnReference = (fixture: GateEntryHistoryCase) => {
  const history = () => runGateHistory(fixture) as Observation[];
  if (DECIDED_BY_WAVES.some((name) => fixture.name.startsWith(name)))
    return runOnWaveReference(fixture.schema, history);
  return runOnStepReference(fixture.schema, history, {
    switches: { conditionProvider: ajvConditionProvider() },
  });
};

// The removed tests compared the table and verify selections with the unselected mode; each now replays on the reference.
describe('gate table histories settle as the reference does', () => {
  it.each([
    gateSelectionCases[0],
    gateSelectionCases[1],
    gateSelectionCases[2],
    gateSelectionCases[3],
    gateSelectionCases[4],
    gateSelectionCases[5],
    gateSelectionCases[6],
    gateSelectionCases[7],
    gateSelectionCases[8],
    gateSelectionCases[9],
    gateSelectionCases[10],
    gateSelectionCases[11],
    gateSelectionCases[12],
    gateSelectionCases[13],
  ])('selection $name', (fixture) => {
    expect(gateSelectionCases).toHaveLength(14);
    if (handSetContextCases.includes(fixture.name)) runGateHistory(fixture);
    else replayOnReference(fixture);
  });

  it.each([
    gateTableCases[0],
    gateTableCases[1],
    gateTableCases[2],
    gateTableCases[3],
    gateTableCases[4],
    gateTableCases[5],
    gateTableCases[6],
    gateTableCases[7],
    gateTableCases[8],
    gateTableCases[9],
    gateTableCases[10],
  ])('table $name', (fixture) => {
    expect(gateTableCases).toHaveLength(11);
    const readRoot = ({ nodes }: Observation) =>
      nodes.find((node) => node.path === '')?.storedValue;
    if (NEVER_SETTLES.some((name) => fixture.name.startsWith(name))) {
      const [before, after] = runGateHistory(fixture) as Observation[];
      expect(after.failure).toContain('Settlement budget exceeded');
      if (fixture.name.startsWith('budget overflow'))
        expect(readRoot(before)).toEqual({ kind: false, a: true, no: 'N' });
      return expect(readRoot(after)).toEqual(readRoot(before));
    }
    const observations = replayOnReference(fixture);
    if (fixture.name.startsWith('converging revival'))
      expect(readRoot(observations[2])).toEqual({ kind: 'b', pb: 'kept' });
  });
});
