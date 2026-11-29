import { expect } from 'vitest';

import { defaultDependencies } from '../../../../__tests__/step-reference/defaultDependencies';
import type { chooseNextDefault } from '../../../../__tests__/step-reference/settleInput/chooseNextDefault';
import { pendingDefaults } from '../../../../__tests__/step-reference/settleInput/pendingDefaults';
import type { SolvedView } from '../../../types/solvedState';
import { selectDefault } from '../../utils/defaults/selectDefault';
import { readBaseline } from './readBaseline';
import { readDefaultDependencies } from './readDefaultDependencies';
import { readDefaultPlace } from './readDefaultPlace';
import { readFieldPath } from './readFieldPath';
import { readLoadScope } from './readLoadScope';

/**
 * Compare a selected default against the same reference solution.
 * @param input - Arguments recorded at the reference selection boundary.
 * @param expected - Reference choice before applying its write.
 */
export function compareDefault(
  input: Parameters<typeof chooseNextDefault>,
  expected: ReturnType<typeof chooseNextDefault>,
): void {
  const [fields, solved, start, installedPositions, marks, load] = input;
  const baseline = readBaseline(fields, start);
  const current = readBaseline(
    fields,
    new Map(
      [...solved.projection.bySlot.values()].map((reading) => [
        reading.instance,
        reading,
      ]),
    ),
  );
  const fillable = pendingDefaults(
    fields,
    solved,
    new Map(),
    new Set(),
    new Set(),
    load?.covers,
  );
  const selections = defaultDependencies(fields);
  const view: SolvedView = {
    ...current,
    defaultPlaces: fillable.flatMap(
      (field) => readDefaultPlace(field, solved, load) ?? [],
    ),
    latentDefaultPlaces: fillable
      .filter(
        ({ template, path }) =>
          template.base.defaultValue !== undefined || selections.has(path),
      )
      .map((field) => ({
        path: readFieldPath(field),
        slot: String(field.slot.id),
        instance: field.slot.instance,
        isEmpty: true,
      })),
    defaultDependencies: readDefaultDependencies(fields, selections),
    injects: [],
    resetInteraction: [],
  };
  const defaultMarks = new Set([...marks].map(String));
  const installed = new Set([...installedPositions].map(String));
  const loadScope = readLoadScope(fields, load);
  const actual = selectDefault(
    view,
    baseline,
    defaultMarks,
    installed,
    loadScope,
  );
  const place = expected && readDefaultPlace(expected.field, solved, load);
  expect(actual).toEqual(
    place && {
      target: { path: place.path },
      value: place.value,
      mode: 'fill',
      origin: { kind: 'default', slot: place.slot, rule: place.rule },
    },
  );
  expect(
    selectDefault(
      {
        ...view,
        defaultPlaces: [...view.defaultPlaces].reverse(),
        latentDefaultPlaces: [...view.latentDefaultPlaces].reverse(),
        defaultDependencies: [...view.defaultDependencies].reverse(),
      },
      baseline,
      defaultMarks,
      installed,
      loadScope,
    ),
  ).toEqual(actual);
}
