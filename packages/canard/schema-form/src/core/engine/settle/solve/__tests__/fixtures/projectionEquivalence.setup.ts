import { createEngine } from '../../../../__tests__/differential-probe/engine/createEngine';
import { runBoundary } from '../../../../__tests__/differential-probe/engine/runBoundary';
import type { ProbeForm } from '../../../../__tests__/differential-probe/types';
import type { ProjectedField } from '../../types/projectedField';
import { projectionObservation } from './generalProjection/projectionObservation';
import { recordProjection } from './generalProjection/recordProjection';

/**
 * Read an isolated mount and its operations through one projection implementation.
 * @param form - Authored field shape and ordered writes
 * @param frozen - Whether to use the frozen whole-root algorithm
 * @param observation - Read during equations, at completion only, or only at public boundaries
 * @param inspect - An optional observer at the same projection boundaries
 * @param reverse - Reverse only the independent components
 * @returns Intermediate projected metadata and final published outputs
 */
export function replay(
  form: ProbeForm,
  frozen: boolean,
  observation: 'early' | 'late' | 'public' = 'early',
  inspect?: (label: string, root: ProjectedField) => void,
  reverse = false,
) {
  Object.assign(projectionObservation, {
    frozen,
    observesEveryCursor: observation === 'early',
    reverse,
    solves: 0,
    readings: [],
    identities: new Map(),
    read: observation === 'early'
      ? (label: string, root: ProjectedField) => {
          recordProjection(label, root);
          inspect?.(label, root);
        }
      : undefined,
  });
  if (observation === 'late')
    projectionObservation.read = (label, root) => {
      if (label === 'complete layout') recordProjection(label, root);
    };
  try {
    const engine = createEngine(form, !('withoutValidator' in form && form.withoutValidator));
    const root = engine.root;
    const boundaries = [];
    for (const operation of [
      { kind: 'load', value: form.data } as const,
      ...(form.operations ?? []),
    ]) {
      const boundary = runBoundary(
        engine,
        operation,
        boundaries.length === 0,
        root.outputValue,
      );
      boundaries.push([
        root.outputValue,
        boundary.intermediate,
        boundary.reportMembers.map((reports) =>
          reports.map(({ code }) => code),
        ),
      ]);
    }
    return {
      solves: projectionObservation.solves,
      readings: projectionObservation.readings,
      boundaries,
    };
  } finally {
    projectionObservation.read = undefined;
    projectionObservation.observesEveryCursor = false;
    projectionObservation.reverse = false;
  }
}
