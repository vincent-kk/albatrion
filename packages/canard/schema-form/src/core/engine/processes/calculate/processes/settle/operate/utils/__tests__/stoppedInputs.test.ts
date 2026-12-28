import { beforeAll, describe, expect, it } from 'vitest';

import type { OperationInput } from '../../../../../structures/contract/types/calculator';
import type { EngineState } from '../../../../../structures/state/types/engineState';
import { operate } from '../operate';
import { compileForm, createEngineState } from './fixtures/createEngineState';
import { REPORT, listReportingCalls } from './fixtures/listReportingCalls';
import { recordInputs } from './fixtures/recordInputs';
import {
  CLOSE,
  countCalculationCalls,
  runCounted,
} from './fixtures/stopInputs';
import { stopRecordedInputs } from './fixtures/stopRecordedInputs';
import { stopClosedInputs } from './fixtures/stopClosedInputs';
import { ENDLESS, FORMS, FORM_INPUTS, WRITTEN } from './fixtures/stoppedForms';

beforeAll(countCalculationCalls, 60_000);

/** Give a form without a context or initial data an input. */
const run = (form: EngineState, input: OperationInput) =>
  operate(form, { context: undefined, initialData: undefined }, input);

describe('an input stopped at the entry of any function', () => {
  it.each(FORM_INPUTS)(
    'leaves nothing in a form with %s when it is input %i, and gives the same again',
    (name, stopped, form) => {
      const recorded = recordInputs({ name, reads: [], ...form });
      if (typeof recorded === 'string') throw new Error(recorded);
      expect(recorded.inputs).toHaveLength(1 + form.steps.length);
      let calls = 0;
      const { stops, differences } = stopRecordedInputs(
        recorded,
        (names, index) => {
          if (index !== stopped) return [];
          calls = names.length;
          return [...names.keys()];
        },
      );
      expect(differences).toEqual([]);
      expect(calls).toBeGreaterThan(0);
      expect(stops).toHaveLength(calls);
      expect(stops.filter((name) => name === CLOSE)).toHaveLength(1);
    },
  );

  it.each(Object.entries(WRITTEN))(
    'leaves nothing of a first input to %s, and the same input gives the same again',
    (_, { schema, input: write }) => {
      const compiled = compileForm(schema as Parameters<typeof compileForm>[0]);
      // The compiled form keeps what its first use finds, which later ones do not look for again.
      run(createEngineState(compiled), write);
      const { stops, differences } = stopRecordedInputs(
        { compiled, context: undefined, inputs: [write, write] },
        (names) => [...names.keys()],
      );
      expect(differences).toEqual([]);
      expect(stops.length).toBeGreaterThan(50);
    },
  );

  it.each(Object.entries(WRITTEN))(
    'leaves nothing of a first input to %s for a load that follows',
    (_, { schema, input: write, loaded }) => {
      const compiled = compileForm(schema as Parameters<typeof compileForm>[0]);
      const load: OperationInput = {
        kind: 'load',
        scope: 'mount',
        value: loaded,
      };
      run(createEngineState(compiled), write);
      const { calls } = runCounted(
        () => run(createEngineState(compiled), write),
        true,
      );
      const fresh = createEngineState(compiled);
      const outcome = run(fresh, load);
      for (const at of calls.keys()) {
        const form = createEngineState(compiled);
        expect(
          runCounted(() => run(form, write), true, at).stoppedAt,
        ).toBeDefined();
        expect(run(form, load)).toEqual(outcome);
        expect(form.readings).toEqual(fresh.readings);
      }
    },
  );

  it.each(Object.entries(ENDLESS))(
    'leaves nothing in a form with %s when it stops while it reports a limit',
    (name, form) => {
      const recorded = recordInputs({ name, reads: [], ...form });
      if (typeof recorded === 'string') throw new Error(recorded);
      const { stops, differences } = stopRecordedInputs(
        recorded,
        listReportingCalls,
      );
      expect(differences).toEqual([]);
      expect(stops.filter((stop) => stop === REPORT)).toHaveLength(1);
      expect(stops).toEqual(
        expect.arrayContaining(['readSegments', 'orderGateReports']),
      );
    },
  );
});

describe('an input stopped after it closed', () => {
  it.each(Object.entries(FORMS))(
    'stays, with every value it gave a form with %s',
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
});
