import { beforeAll, describe, expect, it } from 'vitest';

import type { OperationInput } from '../../../../../structures/contract/types/calculator';
import {
  type CountedModules,
  loadCountedModules,
} from './fixtures/loadCountedModules';
import { recordInputs } from './fixtures/recordInputs';
import { FORM_INPUTS, WRITTEN } from './fixtures/stoppedForms';

/** `stoppedInputs.test.ts` stops at the functions the modules export; here an input stops at every function there is. */
describe('an input stopped at the entry of any function, callback or compiled reader', { timeout: 30_000 }, () => {
  let counted: CountedModules;
  /** Every function some input was stopped at. */
  const reached = new Set<string>();
  beforeAll(async () => {
    counted = await loadCountedModules();
  }, 60_000);

  const stopEverywhere = (
    schema: object,
    context: unknown,
    inputs: readonly OperationInput[],
    isStopped: (index: number) => boolean = () => true,
  ) => {
    const { compileForm, createEngineState, operate, stopRecordedInputs } =
      counted;
    const compiled = compileForm(schema as Parameters<typeof compileForm>[0]);
    // The compiled form keeps the selections its first use reaches, which later forms do not look for again.
    const first = createEngineState(compiled);
    for (const input of inputs)
      operate(first, { context, initialData: undefined }, input);
    const stopped = stopRecordedInputs(
      { compiled, context: context as undefined, inputs },
      (calls, index) => (isStopped(index) ? [...calls.keys()] : []),
    );
    for (const name of stopped.stops) reached.add(name);
    return stopped;
  };

  it.each(FORM_INPUTS)(
    'leaves nothing in a form with %s when it is input %i, and gives the same again',
    (name, stopped, form) => {
      const recorded = recordInputs({ name, reads: [], ...form });
      if (typeof recorded === 'string') throw new Error(recorded);
      const { stops, differences } = stopEverywhere(
        form.schema,
        recorded.context,
        recorded.inputs,
        (index) => index === stopped,
      );
      expect(differences).toEqual([]);
      // Two functions their modules keep to themselves, one of the waves and one of the commit.
      expect(stops).toEqual(
        expect.arrayContaining(['staysField', 'publishChanges']),
      );
    },
  );

  it.each(Object.entries(WRITTEN))(
    'leaves nothing of a first input to %s and gives the same again',
    (_, { schema, input }) => {
      const { stops, differences } = stopEverywhere(schema, undefined, [
        input,
        input,
      ]);
      expect(differences).toEqual([]);
      expect(stops.length).toBeGreaterThan(50);
    },
  );

  /** Collected by the tests above, so it holds only when all of them run. */
  it('has been a compiled condition, a compiled formula and a callback of a wave', () => {
    expect([...reached]).toEqual(
      expect.arrayContaining([
        'bindGateOccurrence > callback',
        'bindExpression > callback',
        'compareAddress > callback',
      ]),
    );
  });
});
