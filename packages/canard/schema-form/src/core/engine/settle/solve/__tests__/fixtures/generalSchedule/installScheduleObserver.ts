// sort-imports-ignore
// Installed by Vitest before the isolated mounts enter Solve or Commit.
import './observeScheduleWork';

import { expect, vi } from 'vitest';

import { SlotBindings } from '../../../../utils/sources/SlotBindings';

import { calculateSolution as calculateFrozenSolution } from '../frozenSolve/utils/graph/calculateSolution';
import { readFrozenEquation, readFrozenSolution } from '../readFrozenEquations';
import { readSolutionFields } from './readSolutionFields';
import { projectionObservation } from '../generalProjection/projectionObservation';
import { generalReadLoopBindings } from './generalReadLoopBindings';
import { generalSettleEquations } from './generalSettleEquations';
import { gateCallOracle } from './gateCallOracle';
import { observeScheduleLayout } from './observeScheduleLayout';
import { scheduleObservation } from './scheduleObservation';

vi.mock('../../../solve', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../solve')>();
  const solve: typeof actual.solve = (input) => {
    const result = scheduleObservation.mode === 'frozen' || scheduleObservation.mode === 'oracle'
      ? calculateFrozenSolution(
          { ...input, canonicalBindings: undefined },
          scheduleObservation.reverse,
          (frozen, reverse) => {
            projectionObservation.solves = ++scheduleObservation.solves;
            const result = generalSettleEquations(frozen, reverse);
            scheduleObservation.demands.push([...result.demands ?? []]);
            return result;
          },
        )
      : actual.solve(input);
    if (scheduleObservation.mode === 'oracle' && result.kind === 'solved') {
      const births = new Map<string, number>();
      for (const [instance, field] of result.view.fields)
        if (field.slot !== undefined) births.set(field.slot, instance);
      gateCallOracle.births = births;
    }
    if (scheduleObservation.mode === 'oracle' && result.kind !== 'solved') {
      gateCallOracle.results?.clear();
      gateCallOracle.births = undefined;
    }
    scheduleObservation.solutions.push(
      result.kind === 'solved'
        ? {
            kind: result.kind,
            live: readSolutionFields(result.view),
            nextInstance: result.nextInstance,
            budgetLayer: result.budgetLayer,
            derivedAdvance: result.derivedAdvance,
            lineageAdvances: result.lineageAdvances,
          }
        : {
            kind: result.kind,
            diagnostic: readSolutionFields(result.diagnostic),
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
      const [input, reverseIndependent, journal] = args;
      const result = actual.settleEquations(
        scheduleObservation.mode === 'cold'
          ? { ...input, canonicalBindings: undefined }
          : input,
        reverseIndependent || scheduleObservation.reverse,
        journal,
      );
      scheduleObservation.demands.push([...result.demands ?? []]);
      return result;
    } finally {
      work.maxProjectedNodes = Math.max(work.maxProjectedNodes, work.projectedNodes);
    }
  };
  return { ...actual, settleEquations };
});

vi.mock('../../../utils/graph/settleLayout/registers/seedChangedReaders', async (importOriginal) => {
  const actual = await importOriginal<
    typeof import('../../../utils/graph/settleLayout/registers/seedChangedReaders')
  >();
  const seedChangedReaders: typeof actual.seedChangedReaders = (...args) =>
    scheduleObservation.mode === 'full' ? undefined : actual.seedChangedReaders(...args);
  return { ...actual, seedChangedReaders };
});

vi.mock('@/schema-form/core/__tests__/fixtures/createTestValidator', async (importOriginal) => {
  const actual = await importOriginal<
    typeof import('@/schema-form/core/__tests__/fixtures/createTestValidator')
  >();
  const createTestValidator: typeof actual.createTestValidator = (...args) => {
    const validator = actual.createTestValidator(...args);
    return {
      ...validator,
      compileGuard(schema, pointer) {
        const guard = validator.compileGuard(schema, pointer);
        return guard && ((value) => {
          scheduleObservation.calls.push(['guard', pointer, value]);
          return guard(value);
        });
      },
    };
  };
  return { ...actual, createTestValidator };
});

vi.mock('../../../utils/graph/settleLayout', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('../../../utils/graph/settleLayout')>();
  const settleLayout: typeof actual.settleLayout = (...args) => {
    const [state, budget, reverse, loops, rows, registers] = args;
    let decisions: ReadonlyMap<string, boolean | undefined> = state.decisions;
    const result = actual.settleLayout(state, budget, reverse, loops, rows, registers && {
      ...registers,
      observeDecisions(prefix) { decisions = prefix; },
    });
    const partitions = scheduleObservation.components.at(-1);
    if (Array.isArray(partitions) && Array.isArray(partitions[0]))
      scheduleObservation.work.omitted += partitions[0].length - scheduleObservation.work.entries;
    scheduleObservation.work.entries = 0;
    observeScheduleLayout(readFrozenSolution(result), budget, decisions, state.tupleEvaluations);
    if (rows && state.input.blueprint.capabilities.hasDerive) {
      let completed = 0;
      for (let address = 0; address < rows.rowCount; address++)
        if (rows.readRow(address)?.formula?.proof) completed++;
      scheduleObservation.certificateSizes.push(completed);
    }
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
        generalReadLoopBindings(root, readFrozenEquation(member), trimmed),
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
  const closeSettlement: typeof actual.closeSettlement = (...args) => {
    actual.closeSettlement(...args);
    const slots = args[0].baseline.instancesBySlot;
    if (!(slots instanceof SlotBindings)) return;
    let count = 0;
    for (const field of args[0].baseline.fields.values()) {
      if (
        field.path.length === 1 &&
        field.strategy === 'terminal' &&
        field.slot !== undefined &&
        slots.readSource(field.slot)?.instance === field.instance
      )
        count++;
    }
    scheduleObservation.bindingSizes.push(count);
    for (const [slot, source] of args[0].sources)
      if (source.instance === undefined && slots.readSource(slot))
        scheduleObservation.retainedRetiredSlots.push(slot);
  };
  return { ...actual, commit, closeSettlement };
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
