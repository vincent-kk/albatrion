import type { Switches } from '../../step-reference/types';
import {
  deliberateClasses,
  engineDefectClasses,
} from '../classification/classes';
import type { DifferenceClass } from '../classification/classes';
import { classifyDifference } from '../classification/classifyDifference';
import { spySettlement } from '../engine/spySettlement';
import type { ReportBoundary } from '../replay/limits';
import { runForm } from '../runForm';
import type { Difference, ProbeForm } from '../types';
import { signature } from './signature';

/** Classification and replay key for an observed discrepancy. */
export interface Observation extends Difference {
  /** Name of the form supplied to both implementations. */
  form: string;
  /** Applicable difference rule. */
  classification: DifferenceClass;
}

/**
 * Replay and aggregate the corpus without losing witnesses or engine work measurements.
 * @param forms - Independent authored work histories.
 * @param options - Reference policy under which to compare the forms.
 * @param reportBoundary - Publishes the currently executing form and boundary.
 * @returns Form and observation counts, named rejections, route hits, and maximum evaluation work.
 */
export function summarizeProbe(
  forms: readonly ProbeForm[],
  options: Pick<Switches, 'neverLiveReactionWrites'>,
  reportBoundary?: ReportBoundary,
) {
  const spies = spySettlement();
  const outside: Record<string, number> = {};
  const rejections: { form: string; reason: string }[] = [];
  const fastPaths: Record<string, number> = {};
  const observations: Observation[] = [];
  let operations = 0;
  let maxEvaluations = { count: 0, declaration: '', operation: 0, form: '' };
  try {
    for (const form of forms) {
      const run = runForm(form, spies, options, reportBoundary);
      operations += run.operations;
      if (run.outside) {
        outside[run.outside] = (outside[run.outside] ?? 0) + 1;
        rejections.push({ form: form.name, reason: run.outside });
      }
      for (const difference of run.differences)
        observations.push({
          ...difference,
          form: form.name,
          classification: classifyDifference(form, difference),
        });
      for (const [operation, { routes, evaluations }] of run.work.entries()) {
        for (const [name, hit] of Object.entries(routes))
          fastPaths[name] = (fastPaths[name] ?? 0) + Number(hit);
        for (const [declaration, count] of Object.entries(evaluations))
          if (count > maxEvaluations.count)
            maxEvaluations = { count, declaration, operation, form: form.name };
      }
    }
  } finally {
    spies.restore();
  }
  const grouped = new Map<string, Observation[]>();
  for (const observation of observations) {
    const group = grouped.get(observation.classification);
    if (group) group.push(observation);
    else grouped.set(observation.classification, [observation]);
  }
  const histogram = Object.fromEntries(
    [...grouped].map(([name, group]) => [
      name,
      {
        forms: new Set(group.map(({ form }) => form)).size,
        signature: signature(group),
      },
    ]),
  );
  const byClass = Object.fromEntries(
    [...grouped].map(([name, group]) => [name, group.length]),
  );
  if (rejections.length) byClass['outside-the-reference'] = rejections.length;
  const engineDefects = engineDefectClasses.flatMap((name) => {
    const observation = grouped.get(name)?.[0];
    const form = forms.find(({ name }) => name === observation?.form);
    if (!form || !observation) return [];
    const { operations, ...authored } = form;
    return [
      {
        name,
        form: {
          ...authored,
          ...(observation.operation > 0 && {
            operations: operations?.slice(0, observation.operation),
          }),
        },
      },
    ];
  });
  return {
    forms: forms.length,
    operations,
    histogram,
    byClass,
    outside,
    fastPaths,
    maxEvaluations,
    engineDefects,
    decided: deliberateClasses.reduce(
      (total, name) => total + (byClass[name] ?? 0),
      0,
    ),
    unregistered: byClass.unregistered ?? 0,
    observations,
    rejections,
  };
}
