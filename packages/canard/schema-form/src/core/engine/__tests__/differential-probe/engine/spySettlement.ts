import { vi } from 'vitest';

import * as equality from '../../../utils/compute/sameValue';
import { applyArraySpliceCalls as arraySplice } from './spySettlement/observeApplyArraySplice';
import { compileBlueprintExpressionsCalls as compileBlueprintExpressions } from './spySettlement/observeCompileBlueprintExpressions';
import { createGatePredicateCalls as createGatePredicate } from './spySettlement/observeCreateGatePredicate';
import { dispatchSetValueCalls as setValue } from './spySettlement/observeDispatchSetValue';
import { evaluateDeriveRoundCalls as derive } from './spySettlement/observeEvaluateDeriveRound';
import { evaluateGateCalls as evaluate } from './spySettlement/observeEvaluateGate';
import { evaluateInjectToCalls as evaluateInjectTo } from './spySettlement/observeEvaluateInjectTo';
import { finishSettlementCalls as finish } from './spySettlement/observeFinishSettlement';
import { readGateWheelSkipCount } from './spySettlement/observeGateWheelEvaluation';
import { keepsHostKeysCalls as compareHost } from './spySettlement/observeKeepsHostKeys';
import { loadFixedFirstTreeCalls as fixedFirst } from './spySettlement/observeLoadFixedFirstTree';
import { loadStaticFirstTreeCalls as staticFirst } from './spySettlement/observeLoadStaticFirstTree';
import { prepareArrayAppendCalls as appendPlan } from './spySettlement/observePrepareArrayAppend';
import { prepareSourcePrunerCalls as preparePruning } from './spySettlement/observePrepareSourcePruner';
import { isPruneInactiveSources } from './spySettlement/observePruneInactiveSources';
import { selectLiteralTableChildrenCalls as literal } from './spySettlement/observeSelectLiteralTableChildren';
import { selectPredicateTableChildrenCalls as predicate } from './spySettlement/observeSelectPredicateTableChildren';
import { staticSpecCalls as interpretStatic } from './spySettlement/observeStaticSpec';

/**
 * Count the actual optimized entries and declaration invocations of the engine.
 * @returns Operation-local counter and mock cleanup.
 */
export function spySettlement() {
  const compareValue = vi.spyOn(equality, 'sameValue');
  const evaluations = new Map<string, number>();
  const handlers = new Map<string, number>();
  let predicateRuns = 0;
  let hasReusedPredicate = false;
  const record = (name: string) => {
    evaluations.set(name, (evaluations.get(name) ?? 0) + 1);
  };

  const compile = compileBlueprintExpressions.getMockImplementation();
  const createPredicate = createGatePredicate.getMockImplementation();
  const evaluateGate = evaluate.getMockImplementation();
  const inject = evaluateInjectTo.getMockImplementation();
  if (!compile || !createPredicate || !evaluateGate || !inject)
    throw new Error('Missing original probe instrumentation targets');

  compileBlueprintExpressions.mockImplementation((context) =>
    compile(context).map((expression) => ({
      ...expression,
      hasCompleteReads: expression.hasCompleteReads,
      evaluate(inputs) {
        record(expression.schemaPath);
        return expression.evaluate(inputs);
      },
    })),
  );
  createGatePredicate.mockImplementation((runtime, occurrence, reads) => {
    const compiled = createPredicate(runtime, occurrence, reads);
    return {
      ...compiled,
      evaluate(input) {
        predicateRuns++;
        if (
          occurrence.gate.kind !== 'active' ||
          typeof occurrence.gate.condition !== 'string'
        )
          record(occurrence.gate.schemaPath);
        return compiled.evaluate(input);
      },
    };
  });
  evaluate.mockImplementation((gate, context, owner, name, reference) => {
    const before = predicateRuns;
    const value = evaluateGate(gate, context, owner, name, reference);
    if (
      !reference &&
      context.kind &&
      !gate.appliesWhen?.length &&
      predicateRuns === before
    )
      hasReusedPredicate = true;
    return value;
  });
  evaluateInjectTo.mockImplementation((source, root, rule) => {
    if (typeof rule.literal === 'function') {
      record(rule.schemaPath);
      handlers.set(source.path, (handlers.get(source.path) ?? 0) + 1);
    }
    return inject(source, root, rule);
  });

  const calls = [
    staticFirst,
    fixedFirst,
    finish,
    literal,
    predicate,
    evaluate,
    compareHost,
    interpretStatic,
    compareValue,
    preparePruning,
    setValue,
    derive,
    appendPlan,
    arraySplice,
    compileBlueprintExpressions,
    createGatePredicate,
    evaluateInjectTo,
  ];
  let gateSkips = readGateWheelSkipCount();
  return {
    begin() {
      for (const spy of calls) spy.mockClear();
      evaluations.clear();
      handlers.clear();
      predicateRuns = 0;
      hasReusedPredicate = false;
      gateSkips = readGateWheelSkipCount();
    },
    read() {
      const contexts = finish.mock.calls.map(([context]) => context);
      const appliedDeriveRounds = contexts.reduce(
        (total, { deriveRounds }) => total + (deriveRounds ?? 0),
        0,
      );
      const routes = {
        'static-first': staticFirst.mock.calls.length > 0,
        'fixed-first': fixedFirst.mock.calls.length > 0,
        'scalar-write': finish.mock.calls.some(
          ([, , scalar]) => scalar === true,
        ),
        'literal-table': literal.mock.calls.length > 0,
        'predicate-table': predicate.mock.calls.length > 0,
        'predicate-memo-reuse': hasReusedPredicate,
        'gate-wheel-skip': readGateWheelSkipCount() > gateSkips,
        'derive-confirmation-skip':
          contexts.length === 1 &&
          !contexts[0]?.exceededBudget &&
          appliedDeriveRounds > 0 &&
          derive.mock.calls.length === appliedDeriveRounds,
        'same-value-distribution':
          compareHost.mock.results.some(
            ({ type, value }) => type === 'return' && value === true,
          ) &&
          compareValue.mock.results.some(
            ({ type, value }, index) =>
              type === 'return' &&
              value === true &&
              interpretStatic.mock.invocationCallOrder.includes(
                compareValue.mock.invocationCallOrder[index] - 1,
              ),
          ),
        'same-value-virtual':
          setValue.mock.calls.some(
            ([node]) => node.behavior.type === 'virtual',
          ) &&
          !contexts.length &&
          compareValue.mock.results.some(
            ({ type, value }) => type === 'return' && value === true,
          ),
        'source-prune-skip': preparePruning.mock.results.some(
          ({ type, value }) =>
            type === 'return' && !isPruneInactiveSources(value),
        ),
        'static-array-append': appendPlan.mock.results.some(
          ({ type, value }) => type === 'return' && value != null,
        ),
        'array-splice': arraySplice.mock.calls.length > 0,
      };
      return {
        routes,
        evaluations: Object.fromEntries(evaluations),
        handlers: Object.fromEntries(handlers),
      };
    },
    restore() {
      compileBlueprintExpressions.mockImplementation(compile);
      createGatePredicate.mockImplementation(createPredicate);
      evaluate.mockImplementation(evaluateGate);
      evaluateInjectTo.mockImplementation(inject);
      for (const spy of calls) spy.mockClear();
      compareValue.mockRestore();
    },
  };
}
