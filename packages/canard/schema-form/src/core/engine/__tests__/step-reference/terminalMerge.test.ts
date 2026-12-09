import { expect, it } from 'vitest';

import { isRenderTerminal } from '@/schema-form/helpers/schemaIdentity';

import {
  terminalMergeCases,
  terminalWholeValue,
} from './fixtures/terminalMergeCases';
import { step } from './step';
import type { Switches } from './types';

/** Mirror the mount verdict at the declaration that authors the input. */
const switches: Switches = {
  terminalVerdict: (schema) => isRenderTerminal(schema) === true,
};

it.each(terminalMergeCases)(
  'merges named keys and preserves whole replacement at $name',
  ({ schema, data, merge, path, expected, whole = terminalWholeValue }) => {
    const load = step(
      schema,
      undefined,
      { kind: 'load', value: data },
      switches,
    );
    expect(load.error).toBeUndefined();
    expect(load.readings.get(path)?.strategy).toBe('terminal');

    const merged = step(schema, load.state, merge, switches);
    expect(merged.error).toBeUndefined();
    expect(merged.readings.get(path)?.value).toEqual(expected);
    expect(merged.readings.get(path)?.keptSource).toEqual(expected);

    const replaced = step(
      schema,
      merged.state,
      { path, value: whole },
      switches,
    );
    expect(replaced.error).toBeUndefined();
    expect(replaced.readings.get(path)?.value).toEqual(whole);
    expect(replaced.readings.get(path)?.keptSource).toEqual(whole);
  },
);
