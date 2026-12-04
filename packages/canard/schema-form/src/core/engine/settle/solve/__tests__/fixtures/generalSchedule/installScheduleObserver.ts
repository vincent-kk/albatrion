// sort-imports-ignore
// Installed by Vitest before the isolated mounts enter Solve or Commit.
import './observeScheduleWork';

import { expect, vi } from 'vitest';

import { projectionObservation } from '../generalProjection/projectionObservation';
import { generalReadLoopBindings } from './generalReadLoopBindings';
import { generalSettleEquations } from './generalSettleEquations';
import { observeScheduleLayout } from './observeScheduleLayout';
import { scheduleObservation } from './scheduleObservation';

vi.mock('../../../solve', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../solve')>();
  const solve: typeof actual.solve = (input) => {
    const result = actual.solve(input);
    scheduleObservation.solutions.push(
      result.kind === 'solved'
        ? {
            kind: result.kind,
            live: [...result.view.fields.keys()],
            nextInstance: result.nextInstance,
            budgetLayer: result.budgetLayer,
            derivedAdvance: result.derivedAdvance,
            lineageAdvances: result.lineageAdvances,
          }
        : {
            kind: result.kind,
            diagnostic: [...result.diagnostic.fields.keys()],
            failure: result.failure,
          },
    );
    return result;
  };
  return { ...actual, solve };
});

vi.mock(
  '../../../../../blueprint/compileBlueprintExpressions',
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import('../../../../../blueprint/compileBlueprintExpressions')
      >();
    const compileBlueprintExpressions: typeof actual.compileBlueprintExpressions =
      (context) =>
        actual.compileBlueprintExpressions(context).map((expression) => {
          const evaluate: typeof expression.evaluate = (...args) => {
            scheduleObservation.calls.push([expression.schemaPath, ...args]);
            return expression.evaluate(...args);
          };
          return Object.freeze(
            Object.defineProperty(
              { ...expression, evaluate },
              'hasCompleteReads',
              { value: expression.hasCompleteReads },
            ),
          );
        });
    return { ...actual, compileBlueprintExpressions };
  },
);

vi.mock('../../../utils/graph/settleEquations', async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import('../../../utils/graph/settleEquations')
    >();
  const settleEquations: typeof actual.settleEquations = (...args) => {
    projectionObservation.solves = ++scheduleObservation.solves;
    const work = scheduleObservation.work;
    work.projectedNodes = 0;
    try {
      if (scheduleObservation.mode === 'frozen')
        return generalSettleEquations(...args);
      const [input, reverseIndependent] = args;
      return actual.settleEquations(
        scheduleObservation.mode === 'full'
          ? { ...input, canonicalBindings: undefined }
          : input,
        reverseIndependent,
      );
    } finally {
      work.maxProjectedNodes = Math.max(work.maxProjectedNodes, work.projectedNodes);
    }
  };
  return { ...actual, settleEquations };
});

vi.mock('../../../utils/graph/settleLayout', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('../../../utils/graph/settleLayout')>();
  const settleLayout: typeof actual.settleLayout = (...args) => {
    const result = actual.settleLayout(...args);
    scheduleObservation.bindingSizes.push(args[0].canonicalLeaves?.size ?? 0);
    observeScheduleLayout(result, args[1], args[0].decisions);
    return result;
  };
  return { ...actual, settleLayout };
});

vi.mock('../../../utils/graph/growArrayLayout', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('../../../utils/graph/growArrayLayout')>();
  const growArrayLayout: typeof actual.growArrayLayout = (...args) => {
    const result = actual.growArrayLayout(...args);
    scheduleObservation.expansions.push([...args[2]]);
    return result;
  };
  return { ...actual, growArrayLayout };
});

vi.mock(
  '../../../utils/graph/settleLayout/settleLoop/readLoopFacts/readLoopBindings',
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import('../../../utils/graph/settleLayout/settleLoop/readLoopFacts/readLoopBindings')
      >();
    const readLoopBindings: typeof actual.readLoopBindings = (...args) => {
      const result = actual.readLoopBindings(...args);
      const [root, member, trimmed] = args;
      expect(result, member.rule.key).toEqual(
        generalReadLoopBindings(root, member, trimmed),
      );
      return result;
    };
    return { ...actual, readLoopBindings };
  },
);

vi.mock('../../../utils/graph/applyEquation', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('../../../utils/graph/applyEquation')>();
  const applyEquation: typeof actual.applyEquation = (...args) => {
    const result = actual.applyEquation(...args);
    if (result.fact)
      scheduleObservation.attempts.push([args[1].rule.key, result.fact]);
    return result;
  };
  return { ...actual, applyEquation };
});

vi.mock('../../../utils/graph/settleComponent', async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import('../../../utils/graph/settleComponent')
    >();
  const settleComponent: typeof actual.settleComponent = (...args) => {
    scheduleObservation.work.restarted++;
    if (args[3]) scheduleObservation.loopRuns++;
    return actual.settleComponent(...args);
  };
  return { ...actual, settleComponent };
});

vi.mock('../../../../commit', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../../commit')>();
  const commit: typeof actual.commit = (...args) => {
    const input = args[0];
    scheduleObservation.checkpoints.push(
      input.kind === 'solved'
        ? [
            input.checkpoint,
            [...input.completedLiveInstances],
            [...input.solved.fields.keys()],
          ]
        : [input.kind, [...input.diagnostic.fields.keys()]],
    );
    return actual.commit(...args);
  };
  return { ...actual, commit };
});

vi.mock('../../../../operation', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../../operation')>();
  const operation: typeof actual.operation = (...args) => {
    const result = actual.operation(...args);
    scheduleObservation.memberEffects.push(
      result.kind === 'refused'
        ? result
        : {
            checkpoint: result.checkpoint,
            clearedInteractions: result.clearedInteractions,
            budgets: result.reports.flatMap((report) =>
              report.kind === 'budget'
                ? [{ phase: report.phase, participants: report.participants }]
                : [],
            ),
            arrayResult: result.arrayResult,
            memberEffects: result.memberEffects,
            automaticWrites: result.automaticWrites,
          },
    );
    return result;
  };
  return { ...actual, operation };
});
