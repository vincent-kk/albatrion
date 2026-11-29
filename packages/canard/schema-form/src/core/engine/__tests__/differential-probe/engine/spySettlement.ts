import { vi } from 'vitest';

import * as compiler from '../../../blueprint/compileBlueprintExpressions/compileBlueprintExpressions';
import * as derivePass from '../../../derive/evaluateDeriveRound/evaluateDeriveRound';
import * as injections from '../../../derive/evaluateDeriveRound/utils/inject/evaluateInjectTo';
import * as splice from '../../../settle/arrangeFieldNodeItems/utils/arraySlots/applyArraySplice';
import * as append from '../../../settle/arrangeFieldNodeItems/utils/arraySlots/prepareArrayAppend';
import * as fixedLoad from '../../../settle/loadFieldNodeAtMount/utils/staticFirst/loadFixedFirstTree';
import * as staticLoad from '../../../settle/loadFieldNodeAtMount/utils/staticFirst/loadStaticFirstTree';
import * as literalTable from '../../../settle/utils/compute/childSelection/gateSelection/selectLiteralTableChildren';
import * as predicateTable from '../../../settle/utils/compute/childSelection/gateSelection/selectPredicateTableChildren';
import * as gates from '../../../settle/utils/gates/evaluateGate';
import { gateWheelEvaluation } from '../../../settle/utils/gates/gateWheelEvaluation';
import * as gatePredicate from '../../../settle/utils/gates/predicates/createGatePredicate';
import * as staticInput from '../../../settle/utils/input/staticSpec';
import * as sameValueHost from '../../../settle/utils/input/utils/keepsHostKeys';
import * as settlement from '../../../settle/utils/settlement/finishSettlement';
import * as sourcePruner from '../../../settle/utils/slots/prepareSourcePruner';
import { pruneInactiveSources } from '../../../settle/utils/slots/pruneInactiveSources';
import * as equality from '../../../utils/compute/sameValue';
import * as callerWrite from '../../../write/utils/entry/dispatchSetValue';

/**
 * Count the actual optimized entries and declaration invocations of the engine.
 * @returns Operation-local counter and mock cleanup.
 */
export function spySettlement() {
  const staticFirst = vi.spyOn(staticLoad, 'loadStaticFirstTree');
  const fixedFirst = vi.spyOn(fixedLoad, 'loadFixedFirstTree');
  const finish = vi.spyOn(settlement, 'finishSettlement');
  const literal = vi.spyOn(literalTable, 'selectLiteralTableChildren');
  const predicate = vi.spyOn(predicateTable, 'selectPredicateTableChildren');
  const compareHost = vi.spyOn(sameValueHost, 'keepsHostKeys');
  const interpretStatic = vi.spyOn(staticInput, 'staticSpec');
  const compareValue = vi.spyOn(equality, 'sameValue');
  const preparePruning = vi.spyOn(sourcePruner, 'prepareSourcePruner');
  const setValue = vi.spyOn(callerWrite, 'dispatchSetValue');
  const derive = vi.spyOn(derivePass, 'evaluateDeriveRound');
  const appendPlan = vi.spyOn(append, 'prepareArrayAppend');
  const arraySplice = vi.spyOn(splice, 'applyArraySplice');
  const evaluations = new Map<string, number>();
  const handlers = new Map<string, number>();
  let predicateRuns = 0;
  let hasReusedPredicate = false;
  const record = (name: string) => {
    evaluations.set(name, (evaluations.get(name) ?? 0) + 1);
  };

  const compile = compiler.compileBlueprintExpressions;
  vi.spyOn(compiler, 'compileBlueprintExpressions').mockImplementation(
    (context) =>
      compile(context).map((expression) => ({
        ...expression,
        hasCompleteReads: expression.hasCompleteReads,
        evaluate(inputs) {
          record(expression.schemaPath);
          return expression.evaluate(inputs);
        },
      })),
  );
  const createPredicate = gatePredicate.createGatePredicate;
  vi.spyOn(gatePredicate, 'createGatePredicate').mockImplementation(
    (runtime, occurrence, reads) => {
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
    },
  );
  const evaluateGate = gates.evaluateGate;
  const evaluate = vi
    .spyOn(gates, 'evaluateGate')
    .mockImplementation((gate, context, owner, name, reference) => {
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
  const inject = injections.evaluateInjectTo;
  vi.spyOn(injections, 'evaluateInjectTo').mockImplementation(
    (source, root, rule) => {
      if (typeof rule.literal === 'function') {
        record(rule.schemaPath);
        handlers.set(source.path, (handlers.get(source.path) ?? 0) + 1);
      }
      return inject(source, root, rule);
    },
  );

  let gateSkips = gateWheelEvaluation.skipCount;
  return {
    begin() {
      for (const spy of [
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
      ])
        spy.mockClear();
      evaluations.clear();
      handlers.clear();
      predicateRuns = 0;
      hasReusedPredicate = false;
      gateSkips = gateWheelEvaluation.skipCount;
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
        'gate-wheel-skip': gateWheelEvaluation.skipCount > gateSkips,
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
            type === 'return' && value !== pruneInactiveSources,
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
    restore: () => vi.restoreAllMocks(),
  };
}
