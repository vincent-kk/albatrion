import { expect, it } from 'vitest';

import {
  readAcceptedValue,
} from '../../../foundations/utils/parse/readAcceptedValue';
import { readInput } from '../readInput';
import {
  scalarKinds,
  scalarOrders,
  scalarSources,
} from '../scalarConversionCases';

it('matches the reference reading for each source and kind ordering', () => {
  for (const types of scalarOrders(scalarKinds)) {
    for (const source of scalarSources) {
      const reading = readInput(source, types);
      expect(readAcceptedValue(source, types)).toBe(reading);
      const [kind] = types;
      if (types.length === 1)
        expect(readAcceptedValue(source, kind)).toBe(reading);
    }
    expect(readAcceptedValue(undefined, types)).toBeUndefined();
  }
});
