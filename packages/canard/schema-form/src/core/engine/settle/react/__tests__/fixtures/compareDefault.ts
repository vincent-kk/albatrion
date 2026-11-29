import { expect } from 'vitest';

import type { chooseNextDefault } from '../../../../__tests__/step-reference/settleInput/chooseNextDefault';
import type { SolvedBaseline, SolvedView } from '../../../types/solvedState';
import { selectDefault } from '../../utils/defaults/selectDefault';
import { readDefaultPlace } from './readDefaultPlace';

/**
 * Compare a selected default against the same reference solution.
 * @param input - Arguments recorded at the reference selection boundary.
 * @param expected - Reference choice before applying its write.
 */
export function compareDefault(
  input: Parameters<typeof chooseNextDefault>,
  expected: ReturnType<typeof chooseNextDefault>,
): void {
  const [fields, solved, , installedPositions, marks] = input;
  const baseline: SolvedBaseline = { fields: new Map(), output: undefined, context: {} };
  const view: SolvedView = {
    ...baseline,
    defaultPlaces: fields.flatMap((field) => readDefaultPlace(field, solved) ?? []),
    latentDefaultPlaces: [],
    defaultDependencies: [],
    injects: [],
    resetInteraction: [],
  };
  const actual = selectDefault(view, baseline, new Set([...marks].map(String)), new Set([...installedPositions].map(String)));
  const place = expected && readDefaultPlace(expected.field, solved);
  expect(actual).toEqual(place && {
    target: { path: place.path },
    value: place.value,
    mode: 'fill',
    origin: { kind: 'default', slot: place.slot, rule: place.rule },
  });
}
