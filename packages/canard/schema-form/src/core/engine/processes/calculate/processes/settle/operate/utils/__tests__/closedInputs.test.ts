import { beforeAll, describe, expect, it } from 'vitest';

import * as closing from '../closeInput';
import {
  type CountedModules,
  loadCountedModules,
} from './fixtures/loadCountedModules';
import { recordInputs } from './fixtures/recordInputs';
import { stopClosedInputs } from './fixtures/stopClosedInputs';
import { countCalculationCalls } from './fixtures/stopInputs';
import { FORMS } from './fixtures/stoppedForms';

describe('an input stopped after it closed', { timeout: 30_000 }, () => {
  let counted: CountedModules;
  /** Every function of the counted engine some input was stopped at. */
  const reached = new Set<string>();
  beforeAll(async () => {
    await countCalculationCalls();
    counted = await loadCountedModules();
  }, 120_000);

  it.each(Object.entries(FORMS))(
    'stays, with every value it gave a form with %s, at an exported function',
    (name, form) => {
      const recorded = recordInputs({ name, reads: [], ...form });
      if (typeof recorded === 'string') throw new Error(recorded);
      const { stops, differences } = stopClosedInputs(recorded);
      expect(differences).toEqual([]);
      expect(stops).toEqual(
        expect.arrayContaining(['freeRetired', 'collectOutcome']),
      );
    },
  );

  it('is named when it keeps something of its record', () => {
    const { closeInput } = closing;
    // The export was replaced by one that counts, so it can be replaced again.
    const exports: object = closing;
    const give = (close: typeof closeInput) =>
      Object.defineProperty(exports, 'closeInput', {
        configurable: true,
        get: () => close,
      });
    const [[name, form]] = Object.entries(FORMS);
    const recorded = recordInputs({ name, reads: [], ...form });
    if (typeof recorded === 'string') throw new Error(recorded);
    give((engineState) => {
      closeInput(engineState);
      engineState.state?.work.overlong.add(987654);
    });
    try {
      expect(stopClosedInputs(recorded).differences).toEqual([
        expect.stringContaining('record work.overlong'),
      ]);
    } finally {
      give(closeInput);
    }
  });

  /** The modules of the counted engine are others than those of the test, so they compile the form themselves. */
  it.each(Object.entries(FORMS))(
    'stays, with every value it gave a form with %s, at any function',
    (name, form) => {
      const recorded = recordInputs({ name, reads: [], ...form });
      if (typeof recorded === 'string') throw new Error(recorded);
      const compiled = counted.compileForm(
        form.schema as Parameters<typeof counted.compileForm>[0],
      );
      const { stops, differences } = counted.stopClosedInputs({
        ...recorded,
        compiled,
      });
      expect(differences).toEqual([]);
      expect(stops).toEqual(
        expect.arrayContaining(['freeRetired', 'collectOutcome']),
      );
      for (const stop of stops) reached.add(stop);
    },
  );

  /** Collected by the tests above, so it holds only when all of them run. */
  it('has been at a callback and at a function a module keeps to itself', () => {
    expect([...reached]).toEqual(
      expect.arrayContaining(['collectInactiveChanges > callback', 'hasReading']),
    );
  });
});
