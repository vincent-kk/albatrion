import { beforeAll, describe, expect, it } from 'vitest';

import type { OperationInput } from '../../../../../structures/contract/types/calculator';
import {
  type CountedModules,
  loadCountedModules,
} from './fixtures/loadCountedModules';
import { recordInputs } from './fixtures/recordInputs';
import { FORMS, WRITTEN } from './fixtures/stoppedForms';

/** `stoppedInputs.test.ts` stops at the functions the modules export; here an input stops at every function there is. */
describe('an input stopped at the entry of any function, callback or compiled reader', () => {
  let counted: CountedModules;
  beforeAll(async () => {
    counted = await loadCountedModules();
  }, 60_000);

  const stopEverywhere = (
    schema: object,
    context: unknown,
    inputs: readonly OperationInput[],
  ) => {
    const { compileForm, createEngineState, operate, stopRecordedInputs } =
      counted;
    const compiled = compileForm(schema as Parameters<typeof compileForm>[0]);
    // The compiled form keeps the selections its first use reaches, which later forms do not look for again.
    const first = createEngineState(compiled);
    for (const input of inputs)
      operate(first, { context, initialData: undefined }, input);
    return stopRecordedInputs(
      { compiled, context: context as undefined, inputs },
      (calls) => [...calls.keys()],
    );
  };

  it.each(Object.entries(FORMS))(
    'leaves nothing in a form with %s and gives the same again',
    (name, form) => {
      const recorded = recordInputs({ name, reads: [], ...form });
      if (typeof recorded === 'string') throw new Error(recorded);
      const { stops, differences } = stopEverywhere(
        form.schema,
        recorded.context,
        recorded.inputs,
      );
      expect(differences).toEqual([]);
      // A function `settleWaves` keeps to itself, and the closures of the compiled form.
      expect(stops).toEqual(
        expect.arrayContaining(['takeEntering', 'publishChanges']),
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
});
